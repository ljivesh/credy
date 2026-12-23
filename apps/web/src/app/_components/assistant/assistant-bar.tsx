'use client';

import { CHAT_MESSAGE_MAX } from '@credy/schemas';
import { ArrowUp, MessagesSquare, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/app/_components/ui/button';
import { useChatStore } from '@/lib/store/chat-store';

/**
 * The prompt bar that floats at the bottom of every dashboard page.
 * Sending a question opens the side panel with the answer. While the panel
 * is open the bar is hidden: the panel has its own message box.
 */
export function AssistantBar() {
  const isOpen = useChatStore((state) => state.isOpen);
  const hasConversation = useChatStore((state) => state.messages.length > 0);
  const status = useChatStore((state) => state.status);
  const open = useChatStore((state) => state.open);
  const send = useChatStore((state) => state.send);
  const [draft, setDraft] = useState('');

  if (isOpen) return null;

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // A reply is still being written: just show it.
    if (!draft.trim() || status !== 'idle') {
      open();
      return;
    }
    open();
    void send(draft);
    setDraft('');
  }

  return (
    // sticky: rides at the bottom of the window while the page scrolls, and
    // takes its own space at the end, so it never hides the page's last row.
    // pointer-events-none lets clicks beside the bar reach the page.
    <div className="pointer-events-none sticky bottom-0 z-30 flex justify-center px-4 pt-2 pb-4">
      <form
        onSubmit={onSubmit}
        className="pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-full border bg-card/95 py-1.5 pr-1.5 pl-4 shadow-black/20 shadow-lg backdrop-blur transition-colors focus-within:border-primary/60"
      >
        <Sparkles
          aria-hidden
          className="size-4 shrink-0 text-primary dark:text-blue-400"
        />
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask the assistant…"
          aria-label="Ask the assistant"
          maxLength={CHAT_MESSAGE_MAX}
          autoComplete="off"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {/* With a conversation and nothing typed, the button reopens it. */}
        {hasConversation && !draft.trim() ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={open}
            className="shrink-0"
          >
            <MessagesSquare /> Open chat
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label="Send to the assistant"
            disabled={!draft.trim()}
            className="size-9 shrink-0 rounded-full"
          >
            <ArrowUp />
          </Button>
        )}
      </form>
    </div>
  );
}
