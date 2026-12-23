'use client';

import type { ConversationSummary } from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { deleteConversation, fetchConversations } from '@/lib/api';
import { formatDay } from '@/lib/dates';
import { useChatStore } from '@/lib/store/chat-store';
import { cn } from '@/lib/utils';

/** The list of past conversations, shown in the panel in place of the chat. */
export function ConversationHistory() {
  const queryClient = useQueryClient();
  const currentId = useChatStore((state) => state.conversationId);
  const loadConversation = useChatStore((state) => state.loadConversation);
  const reset = useChatStore((state) => state.reset);
  const showChat = useChatStore((state) => state.showChat);
  // The conversation whose bin was clicked once; a second click deletes it.
  const [confirming, setConfirming] = useState<string | null>(null);

  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: () => fetchConversations(),
    // New chats are created outside this list, so always ask again.
    staleTime: 0,
  });

  const remove = useMutation({
    mutationFn: (conversation: ConversationSummary) =>
      deleteConversation(conversation.id),
    onSuccess: (_data, conversation) => {
      // Deleting the conversation on screen leaves an empty chat behind it.
      if (conversation.id === currentId) {
        reset();
        useChatStore.getState().showHistory();
      }
      setConfirming(null);
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: () => toast.error('Could not delete the conversation. Try again.'),
  });

  if (conversations.isPending) {
    return (
      <div className="flex-1 space-y-2 p-4" aria-busy="true">
        <span className="sr-only">Loading conversations</span>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (conversations.isError) {
    return (
      <div className="flex-1 p-4">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm"
        >
          <p>Could not load your conversations.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => conversations.refetch()}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (conversations.data.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="font-medium">No conversations yet</p>
        <p className="text-muted-foreground text-sm">
          Each chat with the assistant is kept here.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={showChat}>
          Back to the chat
        </Button>
      </div>
    );
  }

  return (
    <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
      {conversations.data.map((conversation) => (
        <li
          key={conversation.id}
          className={cn(
            'relative flex items-center gap-2 px-4 py-3 transition-colors focus-within:bg-accent/40 hover:bg-accent/40',
            conversation.id === currentId && 'bg-accent/30'
          )}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="truncate font-medium text-sm">
              {/* The whole row opens the conversation: this button's
                  ::after covers it. Delete sits above that layer (z-10). */}
              <button
                type="button"
                onClick={() => void loadConversation(conversation.id)}
                className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                {conversation.title}
              </button>
            </p>
            <p className="truncate text-muted-foreground text-xs">
              {formatDay(conversation.updatedAt)}
              {conversation.scenarioName && ` · ${conversation.scenarioName}`}
            </p>
          </div>

          {confirming === conversation.id ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(conversation)}
              // Moving away without clicking cancels.
              onBlur={() => setConfirming(null)}
              className="relative z-10 shrink-0"
            >
              {remove.isPending && <Loader2 className="animate-spin" />}
              Delete?
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`Delete "${conversation.title}"`}
              onClick={() => setConfirming(conversation.id)}
              className="relative z-10 shrink-0 text-muted-foreground"
            >
              <Trash2 />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
