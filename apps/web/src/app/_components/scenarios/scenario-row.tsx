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
import { formatDay } from '@/lib/dates';
import { formatAud } from '@/lib/money';

interface ScenarioRowProps {
  scenario: Scenario;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/**
 * One saved scenario as a row: who, the best offer, and actions. No date
 * column: the list is already newest first, and the date only matters when
 * the result is out of date, where the tag gives it.
 */
export function ScenarioRow({
  scenario,
  onOpen,
  onRename,
  onDelete,
}: ScenarioRowProps) {
  const { inputs, result } = scenario;
  const top = result.results[0];
  const canBorrow = top !== undefined && top.maxBorrowing > 0;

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
              Rules changed since {formatDay(scenario.calculatedAt)}
            </Badge>
          )}
        </div>
        <p className="truncate text-muted-foreground text-sm">
          {describeHousehold(inputs)} · {inputs.loanTermYears} yrs
        </p>
      </div>

      {/* A fixed width, so the amounts line up down the list. */}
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
