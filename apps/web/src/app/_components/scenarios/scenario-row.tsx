'use client';

import type { Scenario } from '@credy/schemas';
import { ChevronRight, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/app/_components/ui/badge';
import { Button } from '@/app/_components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/app/_components/ui/dropdown-menu';
import { describeHousehold } from '@/lib/client-summary';
import { formatWhen } from '@/lib/dates';
import { formatAud } from '@/lib/money';

interface ScenarioRowProps {
  scenario: Scenario;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** One saved scenario as a row: who, the best offer, when, and actions. */
export function ScenarioRow({
  scenario,
  onOpen,
  onRename,
  onDelete,
}: ScenarioRowProps) {
  const { inputs, result } = scenario;
  const top = result.results[0];
  const canBorrow = top !== undefined && top.maxBorrowing > 0;
  // When the result shown was calculated, which is also the list's order.
  const when = formatWhen(scenario.calculatedAt);

  return (
    <li className="relative flex items-center gap-3 px-4 py-3 transition-colors focus-within:bg-accent/40 hover:bg-accent/40 sm:gap-6 sm:px-5">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <h2 className="truncate font-medium">
            {/* The whole row opens the scenario: this button's ::after
                covers it. The actions menu sits above that layer (z-10). */}
            <button
              type="button"
              onClick={onOpen}
              className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {scenario.name}
            </button>
          </h2>
          {/* Beside the name, so every row keeps the same height. */}
          {scenario.lendersChanged && (
            <Badge
              variant="outline"
              className="shrink-0 border-amber-500/50 font-normal"
            >
              Lender rules changed
            </Badge>
          )}
        </div>
        <p className="truncate text-muted-foreground text-sm">
          {describeHousehold(inputs)} · {inputs.loanTermYears} yrs
          {/* On phones the date moves here; its own column is hidden. */}
          <span className="md:hidden"> · {when}</span>
        </p>
      </div>

      {/* Fixed widths on this column and the next, so the amounts and
          dates line up down the list whatever each row says. */}
      <div className="w-36 shrink-0 space-y-0.5 text-right">
        <p className="font-semibold tabular-nums">
          {formatAud(top?.maxBorrowing ?? 0)}
        </p>
        <p className="text-muted-foreground text-sm">
          {canBorrow
            ? `${top.lenderName} · ${top.interestRatePct}%`
            : 'No lender will lend'}
        </p>
      </div>

      <p className="hidden w-40 shrink-0 whitespace-nowrap text-right text-muted-foreground text-sm md:block">
        {when}
      </p>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Actions for ${scenario.name}`}
            className="relative z-10 shrink-0 text-muted-foreground"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRename}>
            <Pencil /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={onDelete}
            className="text-destructive focus:text-destructive dark:text-red-400 dark:focus:text-red-400"
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChevronRight
        aria-hidden
        className="hidden size-4 shrink-0 text-muted-foreground sm:block"
      />
    </li>
  );
}
