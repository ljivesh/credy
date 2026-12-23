import type { Metadata } from 'next';
import { ClientDetailsForm } from '@/app/_components/calculator/client-details-form';
import { LenderList } from '@/app/_components/calculator/lender-list';
import { SubmittedSummary } from '@/app/_components/calculator/submitted-summary';

export const metadata: Metadata = { title: 'Calculator' };

export default function CalculatorPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="font-semibold text-2xl">Borrowing power</h1>
        <p className="text-muted-foreground text-sm">
          Enter the client's details once to see how much each lender will lend.
        </p>
        <LenderList />
      </div>
      <ClientDetailsForm />
      <SubmittedSummary />
    </div>
  );
}
