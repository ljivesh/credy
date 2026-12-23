import type { Metadata } from 'next';
import { Calculator } from '@/app/_components/calculator/calculator';

export const metadata: Metadata = { title: 'Calculator' };

export default function CalculatorPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <Calculator />
    </div>
  );
}
