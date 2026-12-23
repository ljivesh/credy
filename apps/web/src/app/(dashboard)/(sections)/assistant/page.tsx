import type { Metadata } from 'next';
import { Assistant } from '@/app/_components/assistant/assistant';

export const metadata: Metadata = { title: 'Assistant' };

export default function AssistantPage() {
  return <Assistant />;
}
