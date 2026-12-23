import type { Metadata } from 'next';
import { ScenarioList } from '@/app/_components/scenarios/scenario-list';

export const metadata: Metadata = { title: 'Scenarios' };

export default function ScenariosPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <ScenarioList />
    </div>
  );
}
