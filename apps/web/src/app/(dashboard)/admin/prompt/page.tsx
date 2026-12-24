import type { Metadata } from 'next';
import { PromptManager } from '@/app/_components/prompts/prompt-manager';

export const metadata: Metadata = { title: 'Assistant prompt' };

export default function PromptPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PromptManager />
    </div>
  );
}
