import type { Metadata } from 'next';
import { ScenarioList } from '@/app/_components/scenarios/scenario-list';

export const metadata: Metadata = { title: 'Scenarios' };

export default function ScenariosPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="font-semibold text-2xl">Scenarios</h1>
        <p className="text-muted-foreground text-sm">
          Clients you have saved, with the result at the time.
        </p>
      </div>
      <ScenarioList />
    </div>
  );
}
