'use client';

import { CHAT_MESSAGE_MAX } from '@credy/schemas';
import {
  ArrowLeft,
  ArrowUp,
  History,
  RotateCcw,
  Sparkles,
  Square,
  SquarePen,
  User,
  X,
} from 'lucide-react';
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
import { describeHousehold } from '@/lib/client-summary';
import { useChatStore } from '@/lib/store/chat-store';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { cn } from '@/lib/utils';
import { ConversationHistory } from './conversation-history';
import { ToolUses } from './tool-uses';

/** Shown when there is no client on screen: questions about concepts. */
const GENERAL_SUGGESTIONS = [
  'What is an assessment rate buffer?',
  'How do the three lenders differ?',
  'How does a debt-to-income limit cap borrowing?',
  'Why do lenders count only part of rental income?',
];

/** Shown when a client has been calculated: questions about them. */
const CLIENT_SUGGESTIONS = [
  'Which lender is best for this client, and why?',
  'What is holding their borrowing back?',
  'What if they close their credit cards?',
  'What if the loan term were 25 years?',
];

/**
 * The assistant's side panel: the conversation and a message box.
 * On wide screens it docks beside the page, which stays usable, so a
 * client's figures can be read next to the answer. On small screens it
 * covers the page.
 */
export function AssistantPanel() {
  const isOpen = useChatStore((state) => state.isOpen);
  const messages = useChatStore((state) => state.messages);
  const status = useChatStore((state) => state.status);
  const error = useChatStore((state) => state.error);
  const send = useChatStore((state) => state.send);
  const retry = useChatStore((state) => state.retry);
  const stop = useChatStore((state) => state.stop);
  const reset = useChatStore((state) => state.reset);
  const close = useChatStore((state) => state.close);
  const view = useChatStore((state) => state.view);
  const showHistory = useChatStore((state) => state.showHistory);
  const showChat = useChatStore((state) => state.showChat);
  // The client last calculated in the Calculator; the assistant is told
  // about them with every question.
  const client = useScenarioStore((state) => state.inputs);
  const scenarioName = useScenarioStore((state) => state.scenario?.name);
  const [draft, setDraft] = useState('');

  if (!isOpen) return null;

  const isBusy = status !== 'idle';
  const isEmpty = messages.length === 0;

  function onSubmit() {
    if (isBusy || !draft.trim()) return;
    void send(draft);
    setDraft('');
  }

  return (
    <aside
      aria-label="Assistant"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
      // Small screens: over the whole page. Large: a column that stays in
      // view (sticky, full window height) while the page beside it scrolls.
      className="fixed inset-0 z-40 flex flex-col bg-background lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-svh lg:w-[26rem] lg:shrink-0 lg:border-l"
    >
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles
            aria-hidden
            className="size-4 text-primary dark:text-blue-400"
          />
          {view === 'history' ? 'Past conversations' : 'Assistant'}
        </h2>
        <div className="flex items-center gap-1">
          {view === 'history' ? (
            <Button type="button" variant="ghost" size="sm" onClick={showChat}>
              <ArrowLeft /> Back
            </Button>
          ) : (
            <>
              {!isEmpty && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="New chat"
                  title="New chat"
                  onClick={reset}
                >
                  <SquarePen />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Past conversations"
                title="Past conversations"
                onClick={showHistory}
              >
                <History />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Close the assistant"
            onClick={close}
          >
            <X />
          </Button>
        </div>
      </div>

      {view === 'history' && <ConversationHistory />}

      {view === 'chat' && isEmpty && !isBusy && (
        <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-y-auto p-4">
          <div className="space-y-1">
            <h3 className="font-semibold text-lg">
              {client ? 'Ask about this client' : 'Ask about lending'}
            </h3>
            <p className="text-muted-foreground text-sm">
              {client
                ? 'Every figure comes from the calculator, including what-ifs.'
                : "Give it a client's details, or calculate one first, and it can run the numbers."}
            </p>
          </div>
          <div className="grid gap-2">
            {(client ? CLIENT_SUGGESTIONS : GENERAL_SUGGESTIONS).map(
              (suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="rounded-xl border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {suggestion}
                </button>
              )
            )}
          </div>
        </div>
      )}

      {view === 'chat' && (!isEmpty || isBusy) && (
        <ChatContainerRoot className="min-h-0 flex-1">
          <ChatContainerContent className="gap-5 p-4">
            {messages.map((message) =>
              message.role === 'user' ? (
                <Message key={message.id} className="justify-end">
                  <MessageContent className="max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-2 text-sm">
                    {message.content}
                  </MessageContent>
                </Message>
              ) : (
                <Message key={message.id} className="flex-col gap-2">
                  <ToolUses tools={message.tools ?? []} />
                  {message.content.trim() && (
                    <MessageContent
                      markdown
                      className="min-w-0 bg-transparent p-0 text-sm"
                    >
                      {message.content}
                    </MessageContent>
                  )}
                </Message>
              )
            )}

            {/* Until the first words arrive, including while tools run. */}
            {isBusy && !messages.at(-1)?.content.trim() && (
              <Message>
                <TypingLoader className="h-6" />
              </Message>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/50 px-3 py-2.5 text-sm dark:border-red-400/50"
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

      {/* The message box. Sending from the history view starts a new chat
          view, so it is hidden there to avoid surprises. */}
      <div
        className={cn(
          'shrink-0 space-y-2 p-4 pt-2',
          view === 'history' && 'hidden'
        )}
      >
        {client && (
          <p className="flex items-center gap-1.5 px-1 text-muted-foreground text-xs">
            <User aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">
              Client: {scenarioName ?? describeHousehold(client)}
            </span>
          </p>
        )}
        <PromptInput
          value={draft}
          onValueChange={setDraft}
          onSubmit={onSubmit}
          isLoading={isBusy}
        >
          <PromptInputTextarea
            placeholder={
              client ? 'Ask about this client…' : 'Ask about lending…'
            }
            aria-label="Message the assistant"
            maxLength={CHAT_MESSAGE_MAX}
            // The panel appears because the broker asked for it.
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
    </aside>
  );
}
