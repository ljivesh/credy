'use client';

import { CHAT_MESSAGE_MAX } from '@credy/schemas';
import { ArrowUp, RotateCcw, Sparkles, Square, SquarePen } from 'lucide-react';
import { useState } from 'react';
import {
  ChatContainerContent,
  ChatContainerRoot,
} from '@/app/_components/prompt-kit/chat-container';
import { TypingLoader } from '@/app/_components/prompt-kit/loader';
import { Message, MessageContent } from '@/app/_components/prompt-kit/message';
import {
  PromptInput,
  PromptInputActions,
  PromptInputTextarea,
} from '@/app/_components/prompt-kit/prompt-input';
import { Button } from '@/app/_components/ui/button';
import { useChatStore } from '@/lib/store/chat-store';

const SUGGESTIONS = [
  'What is an assessment rate buffer?',
  'Why would a lender use its own living expense figure instead of the declared one?',
  'How does a debt-to-income limit cap borrowing?',
  'Why do lenders count only part of rental income?',
];

/** The assistant page: the conversation, and the box to write in. */
export function Assistant() {
  const messages = useChatStore((state) => state.messages);
  const status = useChatStore((state) => state.status);
  const error = useChatStore((state) => state.error);
  const send = useChatStore((state) => state.send);
  const retry = useChatStore((state) => state.retry);
  const stop = useChatStore((state) => state.stop);
  const reset = useChatStore((state) => state.reset);
  const [draft, setDraft] = useState('');

  const isBusy = status !== 'idle';
  const isEmpty = messages.length === 0;

  function onSubmit() {
    if (isBusy || !draft.trim()) return;
    void send(draft);
    setDraft('');
  }

  return (
    // Fills the space under the page header, so only the messages scroll.
    <div className="mx-auto flex h-[calc(100dvh-6.5rem)] max-w-3xl flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
        <h1 className="font-semibold text-2xl">Assistant</h1>
        {!isEmpty && (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            <SquarePen /> New chat
          </Button>
        )}
      </div>

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-6 text-center">
          <div className="space-y-2">
            <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-blue-400">
              <Sparkles className="size-5" />
            </span>
            <h2 className="font-semibold text-xl">Ask about lending</h2>
            <p className="mx-auto max-w-md text-muted-foreground text-sm">
              Questions about serviceability, buffers, expenses and limits. For
              a client's actual figures, use the Calculator.
            </p>
          </div>
          <div className="grid w-full gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void send(suggestion)}
                className="rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ChatContainerRoot className="min-h-0 flex-1">
          <ChatContainerContent className="gap-6 px-1 py-4">
            {messages.map((message) =>
              message.role === 'user' ? (
                <Message key={message.id} className="justify-end">
                  <MessageContent className="max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-2.5">
                    {message.content}
                  </MessageContent>
                </Message>
              ) : (
                <Message key={message.id}>
                  <MessageContent markdown className="bg-transparent p-0">
                    {message.content}
                  </MessageContent>
                </Message>
              )
            )}

            {status === 'waiting' && (
              <Message>
                <TypingLoader className="h-6" />
              </Message>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/50 px-4 py-3 text-sm dark:border-red-400/50"
              >
                <p className="text-destructive dark:text-red-400">{error}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void retry()}
                >
                  <RotateCcw /> Try again
                </Button>
              </div>
            )}
          </ChatContainerContent>
        </ChatContainerRoot>
      )}

      <div className="shrink-0 space-y-2 pt-2">
        <PromptInput
          value={draft}
          onValueChange={setDraft}
          onSubmit={onSubmit}
          isLoading={isBusy}
        >
          <PromptInputTextarea
            placeholder="Ask about lending…"
            aria-label="Message the assistant"
            maxLength={CHAT_MESSAGE_MAX}
            autoFocus
          />
          <PromptInputActions className="justify-end px-1 pb-1">
            {isBusy ? (
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Stop writing"
                // The box focuses the textarea on click; not for this button.
                onClick={(event) => {
                  event.stopPropagation();
                  stop();
                }}
                className="size-9 rounded-full"
              >
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                type="button"
                size="icon"
                aria-label="Send message"
                disabled={!draft.trim()}
                onClick={onSubmit}
                className="size-9 rounded-full"
              >
                <ArrowUp />
              </Button>
            )}
          </PromptInputActions>
        </PromptInput>
        <p className="text-center text-muted-foreground text-xs">
          General information for brokers, not financial advice. The assistant
          can be wrong.
        </p>
      </div>
    </div>
  );
}
