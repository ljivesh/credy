import type { ChatToolName } from '@credy/schemas';
import {
  Calculator,
  Check,
  Landmark,
  Loader2,
  TriangleAlert,
} from 'lucide-react';
import type { ToolUse } from '@/lib/store/chat-store';

const TOOLS: Record<
  ChatToolName,
  { icon: typeof Calculator; running: string; done: string; failed: string }
> = {
  calculate_borrowing_power: {
    icon: Calculator,
    running: 'Running the calculator',
    done: 'Ran the calculator',
    failed: 'The calculator rejected the details',
  },
  get_lender_rules: {
    icon: Landmark,
    running: 'Checking lender rules',
    done: 'Checked lender rules',
    failed: 'Could not read lender rules',
  },
};

/**
 * Shows which tools the assistant used for a reply, so the broker can see
 * that a figure came from the calculator and not from the model's head.
 */
export function ToolUses({ tools }: { tools: ToolUse[] }) {
  if (tools.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-1.5">
      {tools.map((tool) => {
        const { icon: Icon, running, done, failed } = TOOLS[tool.name];
        return (
          <li
            key={tool.id}
            className="flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-muted-foreground text-xs"
          >
            <Icon aria-hidden className="size-3.5" />
            {tool.status === 'started' && running}
            {tool.status === 'finished' && done}
            {tool.status === 'failed' && failed}
            {tool.status === 'started' && (
              <Loader2 aria-hidden className="size-3 animate-spin" />
            )}
            {tool.status === 'finished' && (
              <Check
                aria-hidden
                className="size-3 text-green-600 dark:text-green-400"
              />
            )}
            {tool.status === 'failed' && (
              <TriangleAlert aria-hidden className="size-3 text-amber-500" />
            )}
          </li>
        );
      })}
    </ul>
  );
}
