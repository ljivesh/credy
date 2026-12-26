'use client';

import type { AdminLender, SaveLender } from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/app/_components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/app/_components/ui/sheet';
import { Skeleton } from '@/app/_components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/_components/ui/table';
import {
  ApiError,
  createLender,
  fetchAdminLenders,
  updateLender,
} from '@/lib/api';
import { cn } from '@/lib/utils';
import { LenderForm } from './lender-form';

const QUERY_KEY = ['admin-lenders'];

const dollars = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});

/** What the sheet is doing: closed, adding a lender, or editing one. */
type Editing = null | 'new' | AdminLender;

/**
 * The Lenders page: every lender's rules in a table, and a side sheet to
 * add a lender or change one. Lenders are switched off, never deleted.
 */
export function LenderManager() {
  const queryClient = useQueryClient();
  const lenders = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAdminLenders });
  const [editing, setEditing] = useState<Editing>(null);
  const lender = editing === 'new' ? null : editing;

  const save = useMutation({
    mutationFn: (values: SaveLender) =>
      lender ? updateLender(lender.id, values) : createLender(values),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      // Saved scenarios may now be out of date.
      void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
      setEditing(null);
      toast.success(lender ? `${saved.name} saved` : `${saved.name} added`);
    },
    onError: (error) =>
      toast.error(
        // 409: the name is taken, or this is the last active lender.
        error instanceof ApiError && error.status === 409
          ? error.message
          : 'Could not save. Try again.'
      ),
  });

  const list = lenders.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-semibold text-2xl">Lenders</h1>
          <p className="text-muted-foreground text-sm">
            The rules each lender uses to assess a client. A change applies to
            the next calculation; saved scenarios then offer to recalculate.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus />
          Add lender
        </Button>
      </div>

      {lenders.isPending && <Skeleton className="h-48 w-full" />}
      {lenders.isError && (
        <div className="rounded-lg border border-red-400/60 p-4 text-sm">
          <p className="text-red-500 dark:text-red-400">
            Could not load the lenders.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => lenders.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {lenders.isSuccess && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lender</TableHead>
                <TableHead className="text-right">Interest rate</TableHead>
                <TableHead className="text-right">Buffer</TableHead>
                <TableHead className="text-right">Rental counted</TableHead>
                <TableHead className="text-right">Card commitment</TableHead>
                <TableHead className="text-right">Min. single</TableHead>
                <TableHead className="text-right">Min. couple</TableHead>
                <TableHead className="text-right">Per dependant</TableHead>
                <TableHead className="text-right">Max DTI</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="text-center">
                    No lenders yet. Add one to start calculating.
                  </TableCell>
                </TableRow>
              )}
              {list.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(
                    'tabular-nums',
                    !row.active && 'text-muted-foreground'
                  )}
                >
                  <TableCell className="font-medium">
                    {row.name}
                    {!row.active && (
                      <span className="ml-2 rounded-md border px-1.5 py-0.5 font-normal text-xs">
                        Inactive
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {row.interestRatePct}%
                  </TableCell>
                  <TableCell className="text-right">
                    {row.assessmentBufferPct}%
                  </TableCell>
                  <TableCell className="text-right">
                    {row.rentalIncomeSharePct}%
                  </TableCell>
                  <TableCell className="text-right">
                    {row.cardCommitmentPct}%
                  </TableCell>
                  <TableCell className="text-right">
                    {dollars.format(row.minExpensesSingle)}
                  </TableCell>
                  <TableCell className="text-right">
                    {dollars.format(row.minExpensesCouple)}
                  </TableCell>
                  <TableCell className="text-right">
                    {dollars.format(row.minExpensesPerDependant)}
                  </TableCell>
                  <TableCell className="text-right">{row.maxDti}×</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditing(row)}
                      aria-label={`Edit ${row.name}`}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="mb-6">
            <SheetTitle>
              {lender ? `Edit ${lender.name}` : 'Add lender'}
            </SheetTitle>
            <SheetDescription>
              {lender
                ? 'Changes apply to the next calculation.'
                : 'The new lender is included in the next calculation.'}
            </SheetDescription>
          </SheetHeader>
          {editing !== null && (
            <LenderForm
              // A fresh form for each lender opened.
              key={lender?.id ?? 'new'}
              lender={lender}
              saving={save.isPending}
              onSave={(values) => save.mutate(values)}
              onCancel={() => setEditing(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
