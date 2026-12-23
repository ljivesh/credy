'use client';

import type { ClientInputs, LenderResult } from '@credy/schemas';
import { Pencil, Plus, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { Badge } from '@/app/_components/ui/badge';
import { Button } from '@/app/_components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/_components/ui/table';
import { describeHousehold } from '@/lib/client-summary';
import { formatAud } from '@/lib/money';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { cn } from '@/lib/utils';
import { AnimatedMoney } from './animated-money';
import { SaveScenario } from './save-scenario';
import { StaleResultNotice } from './stale-result-notice';
import { LAST_STEP } from './steps';

/** "Servicing limit", "DTI limit", or why the servicing limit is $0. */
function limitLabel(result: LenderResult): string {
  if (result.limitApplied === 'dti') return 'DTI limit';
  if (result.monthlySurplus < 0) return 'Servicing (negative surplus)';
  if (result.monthlySurplus === 0) return 'Servicing (no surplus)';
  return 'Servicing limit';
}

/** One line reminding the broker whose numbers these are. */
function clientSummary(inputs: ClientInputs): string {
  return [
    describeHousehold(inputs),
    `${formatAud(inputs.netMonthlyIncome)} net / month`,
    `${inputs.loanTermYears}-year loan`,
  ].join(' · ');
}

const PLACES = ['Best', '2nd best', '3rd best'];

function LenderCard({
  result,
  isBest,
  top,
  index,
}: {
  result: LenderResult;
  isBest: boolean;
  /** The first-ranked lender, to compare this one against. */
  top: LenderResult;
  /** Position in the ranking, 0 for the first. */
  index: number;
}) {
  const gap = top.maxBorrowing - result.maxBorrowing;
  // Offers as much as the best lender, but at a higher rate.
  const isRunnerUp = !isBest && gap === 0 && result.maxBorrowing > 0;

  return (
    <motion.article
      // Cards rise in one after another.
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.08 }}
      className={cn(
        'relative flex flex-col gap-4 rounded-xl border bg-card p-5',
        isBest && 'border-primary ring-1 ring-primary',
        // A quieter version of the best card's border.
        isRunnerUp && 'border-primary/50'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-lg">{result.lenderName}</h3>
        {isBest && (
          <Badge className="gap-1">
            <Trophy className="size-3" /> Best
          </Badge>
        )}
        {isRunnerUp && (
          <Badge
            variant="outline"
            className="border-primary/50 text-primary dark:text-blue-400"
          >
            {PLACES[index] ?? 'Same amount'}
          </Badge>
        )}
      </div>

      <div>
        <p className="text-muted-foreground text-xs uppercase tracking-wide">
          Maximum borrowing
        </p>
        <p className="font-bold text-3xl tabular-nums">
          <AnimatedMoney value={result.maxBorrowing} from={0} />
        </p>
        <p className="min-h-5 text-muted-foreground text-sm">
          {isBest && 'Lends the most'}
          {isRunnerUp && 'Same amount, higher rate'}
          {gap > 0 && `${formatAud(gap)} less than the most`}
        </p>
      </div>

      <dl className="space-y-2 border-t pt-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Monthly repayment</dt>
          <dd className="font-medium tabular-nums">
            {formatAud(result.monthlyRepayment)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Interest rate</dt>
          <dd className="font-medium tabular-nums">
            {result.interestRatePct}%
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Limit applied</dt>
          <dd>
            <Badge variant="outline">{limitLabel(result)}</Badge>
          </dd>
        </div>
      </dl>
    </motion.article>
  );
}

/** A row of the breakdown table: one figure, across every lender. */
function BreakdownRow({
  label,
  hint,
  results,
  value,
  emphasise,
}: {
  label: string;
  hint?: string;
  results: LenderResult[];
  value: (result: LenderResult) => React.ReactNode;
  /** Bold the cell for lenders where this row is the limit that applied. */
  emphasise?: (result: LenderResult) => boolean;
}) {
  return (
    <TableRow>
      {/* On a phone the table scrolls sideways; the step name stays put. */}
      <TableHead
        scope="row"
        className="sticky left-0 h-auto max-w-32 whitespace-normal bg-card py-3 font-normal sm:max-w-none sm:whitespace-nowrap"
      >
        <span className="text-foreground">{label}</span>
        {hint && <span className="hidden text-xs sm:block">{hint}</span>}
      </TableHead>
      {results.map((result) => (
        <TableCell
          key={result.lenderId}
          className={cn(
            'text-right tabular-nums',
            emphasise?.(result) &&
              'font-semibold text-primary dark:text-blue-400'
          )}
        >
          {value(result)}
        </TableCell>
      ))}
    </TableRow>
  );
}

function Breakdown({ results }: { results: LenderResult[] }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-semibold text-lg">Why the numbers differ</h3>
        <p className="text-muted-foreground text-sm">
          Each lender's working, per month unless stated. The limit that applied
          is highlighted.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 min-w-32 bg-card sm:min-w-44">
                Step
              </TableHead>
              {results.map((result) => (
                <TableHead key={result.lenderId} className="text-right">
                  {result.lenderName}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <BreakdownRow
              label="Living expenses used"
              hint="Higher of declared and the lender's minimum"
              results={results}
              value={(r) => (
                <>
                  {formatAud(r.livingExpensesUsed)}
                  <span className="block font-normal text-muted-foreground text-xs">
                    {r.expensesBasis === 'declared'
                      ? 'declared'
                      : 'lender minimum'}
                  </span>
                </>
              )}
            />
            <BreakdownRow
              label="Rental income counted"
              results={results}
              value={(r) => formatAud(r.rentalIncomeCounted)}
            />
            <BreakdownRow
              label="Credit card commitment"
              results={results}
              value={(r) => formatAud(r.cardCommitment)}
            />
            <BreakdownRow
              label="Monthly surplus"
              hint="Left over to repay a new loan"
              results={results}
              value={(r) => (
                <span
                  className={cn(
                    r.monthlySurplus < 0 && 'text-destructive dark:text-red-400'
                  )}
                >
                  {formatAud(r.monthlySurplus)}
                </span>
              )}
            />
            <BreakdownRow
              label="Assessment rate"
              hint="Interest rate plus the lender's buffer"
              results={results}
              value={(r) => `${r.assessmentRatePct}%`}
            />
            <BreakdownRow
              label="Servicing limit"
              hint="What the surplus can repay at the assessment rate"
              results={results}
              value={(r) => formatAud(r.servicingLimit)}
              emphasise={(r) => r.limitApplied === 'servicing'}
            />
            <BreakdownRow
              label="DTI limit"
              hint="Gross income × the lender's cap, less existing debts"
              results={results}
              value={(r) => formatAud(r.dtiLimit)}
              emphasise={(r) => r.limitApplied === 'dti'}
            />
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

/** The lender comparison shown after Calculate. */
export function Results() {
  const inputs = useScenarioStore((state) => state.inputs);
  const result = useScenarioStore((state) => state.result);
  const scenario = useScenarioStore((state) => state.scenario);
  const editDetails = useScenarioStore((state) => state.editDetails);
  const clear = useScenarioStore((state) => state.clear);

  if (!inputs || !result) return null;

  const { results, bestLenderIds } = result;
  const top = results[0];
  const best = top?.maxBorrowing ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-semibold text-2xl">
            {scenario?.name ?? 'Borrowing power'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {clientSummary(inputs)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Quietest first, the main action last. */}
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            <Plus /> New client
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => editDetails(LAST_STEP)}
          >
            <Pencil /> Edit details
          </Button>
          <SaveScenario />
        </div>
      </div>

      <StaleResultNotice />

      {results.length === 0 && (
        <p className="rounded-xl border bg-card p-6 text-muted-foreground">
          No lenders are set up yet, so there is nothing to compare.
        </p>
      )}

      {results.length > 0 && best === 0 && (
        <p className="rounded-xl border bg-card p-4 text-sm" role="status">
          No lender will lend to this client on these figures. The breakdown
          below shows where each one falls short.
        </p>
      )}

      {/* Side by side on wide screens, stacked on phones. */}
      <div className="grid gap-4 md:grid-cols-3">
        {top &&
          results.map((lenderResult, index) => (
            <LenderCard
              key={lenderResult.lenderId}
              result={lenderResult}
              isBest={bestLenderIds.includes(lenderResult.lenderId)}
              top={top}
              index={index}
            />
          ))}
      </div>

      {results.length > 0 && <Breakdown results={results} />}
    </div>
  );
}
