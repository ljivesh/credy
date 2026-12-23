import { toLender } from '@credy/db';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/_components/ui/table';
import { db } from '@/server/db';

// Read on every request: lenders can change at any time.
export const dynamic = 'force-dynamic';

const dollars = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});

/** Read-only for now: adding and editing lenders comes with the API. */
export default async function LendersPage() {
  const rows = await db.lender.findMany({ orderBy: { name: 'asc' } });
  const lenders = rows.map(toLender);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-semibold text-2xl">Lenders</h1>
        <p className="text-muted-foreground text-sm">
          The rules each lender uses to assess a client.
        </p>
      </div>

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
            </TableRow>
          </TableHeader>
          <TableBody>
            {lenders.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center">
                  No lenders yet. Run <code>pnpm db:seed</code>.
                </TableCell>
              </TableRow>
            )}
            {lenders.map((lender) => (
              <TableRow key={lender.id}>
                <TableCell className="font-medium">{lender.name}</TableCell>
                <TableCell className="text-right">
                  {lender.interestRatePct}%
                </TableCell>
                <TableCell className="text-right">
                  {lender.assessmentBufferPct}%
                </TableCell>
                <TableCell className="text-right">
                  {lender.rentalIncomeSharePct}%
                </TableCell>
                <TableCell className="text-right">
                  {lender.cardCommitmentPct}%
                </TableCell>
                <TableCell className="text-right">
                  {dollars.format(lender.minExpensesSingle)}
                </TableCell>
                <TableCell className="text-right">
                  {dollars.format(lender.minExpensesCouple)}
                </TableCell>
                <TableCell className="text-right">
                  {dollars.format(lender.minExpensesPerDependant)}
                </TableCell>
                <TableCell className="text-right">{lender.maxDti}×</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
