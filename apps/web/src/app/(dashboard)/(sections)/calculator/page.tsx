import type { Metadata } from 'next';
import { SubmittedSummary } from '@/app/_components/calculator/submitted-summary';
import { Wizard } from '@/app/_components/calculator/wizard';

export const metadata: Metadata = { title: 'Calculator' };

export default function CalculatorPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Wizard />
      <SubmittedSummary />
    </div>
  );
}
