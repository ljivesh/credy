import type { Metadata } from 'next';
import { TraceList } from '@/app/_components/traces/trace-list';

export const metadata: Metadata = { title: 'Traces' };

export default function TracesPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <TraceList />
    </div>
  );
}
