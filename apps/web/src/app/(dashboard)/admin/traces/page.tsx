import type { Metadata } from 'next';
import { TraceList } from '@/app/_components/traces/trace-list';

export const metadata: Metadata = { title: 'Traces' };

export default async function TracesPage({
  searchParams,
}: {
  searchParams: Promise<{ prompt?: string }>;
}) {
  // ?prompt=3 lists only the replies prompt version 3 answered.
  const { prompt } = await searchParams;
  const version =
    prompt !== undefined && /^\d+$/.test(prompt) ? +prompt : undefined;
  return (
    <div className="mx-auto max-w-6xl">
      <TraceList promptVersion={version} />
    </div>
  );
}
