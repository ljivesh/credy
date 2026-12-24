import type { ChatMessage, ToolUse } from '@credy/schemas';
import { create } from 'zustand';
import {
  ApiError,
  fetchConversation,
  fetchConversations,
  streamChat,
} from '@/lib/api';
import { useScenarioStore } from './scenario-store';

/** A message on screen. */
export interface DisplayMessage extends ChatMessage {
  id: string;
  /** The tools the assistant used for this reply, in order. */
  tools: ToolUse[];
}

interface ChatState {
  /** The conversation on screen, as stored by the API; null before the first reply. */
  conversationId: string | null;
  messages: DisplayMessage[];
  /**
   * idle: ready for a message. waiting: sent, nothing back yet.
   * streaming: the reply is arriving.
   */
  status: 'idle' | 'waiting' | 'streaming';
  /** Why the last reply failed, if it did. */
  error: string | null;
  /** Whether the side panel is showing. */
  isOpen: boolean;
  /** What the panel shows: the conversation, or the list of past ones. */
  view: 'chat' | 'history';

  open: () => void;
  close: () => void;
  showHistory: () => void;
  showChat: () => void;
  send: (text: string) => Promise<void>;
  /** Asks again for a reply to the last question, after a failure. */
  retry: () => Promise<void>;
  /** Stops the reply being written and keeps what has arrived. */
  stop: () => void;
  /** Starts a new, empty conversation. */
  reset: () => void;
  /** Puts a stored conversation on screen. */
  loadConversation: (id: string) => Promise<void>;
  /**
   * When a saved scenario is opened: brings back the latest conversation
   * about it, or starts a new one, so a chat about another client does not
   * carry over.
   */
  loadForScenario: (scenarioId: string) => Promise<void>;
}

// The request in flight, if any. Outside the store: it is not something
// to render.
let inFlight: AbortController | null = null;

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'You have been signed out. Sign in again.';
    if (error.status === 503) return 'The assistant is not set up yet.';
    if (error.status === 404) return 'This conversation no longer exists.';
    // 200: an error event from inside the stream. 429: the daily message
    // limit. Both are already worded for people.
    if (error.status === 200 || error.status === 429) return error.message;
  }
  return 'The assistant could not answer. Try again.';
}

/** A new, empty conversation. */
const EMPTY: Pick<
  ChatState,
  'conversationId' | 'messages' | 'status' | 'error'
> = {
  conversationId: null,
  messages: [],
  status: 'idle',
  error: null,
};

// The messages shown are a copy of what the API stores. They survive
// moving between pages; after a reload they come back from the history.
export const useChatStore = create<ChatState>()((set, get) => {
  /** Sends `message` and shows the reply as it arrives. */
  async function requestReply(message: string) {
    const { inputs, scenario } = useScenarioStore.getState();
    const reply: DisplayMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      tools: [],
    };
    inFlight = new AbortController();
    const { signal } = inFlight;
    set({ status: 'waiting', error: null });

    try {
      await streamChat(
        {
          conversationId: get().conversationId ?? undefined,
          message,
          // The client last calculated in the Calculator, if there is
          // one, so the assistant knows who "this client" is.
          client: inputs ?? undefined,
          scenarioId: scenario?.id,
        },
        (event) => {
          if (event.type === 'conversation') {
            set({ conversationId: event.id });
            return;
          }
          if (event.type === 'delta') {
            reply.content += event.text;
          } else {
            // `started` adds the tool; `finished` / `failed` update it.
            const { type: _type, ...tool } = event;
            reply.tools = [
              ...reply.tools.filter((used) => used.id !== tool.id),
              tool,
            ];
          }
          set((state) => ({
            status: 'streaming',
            // Replace the reply if it is already shown, otherwise add it.
            messages: [
              ...state.messages.filter((shown) => shown.id !== reply.id),
              { ...reply },
            ],
          }));
        },
        signal
      );
    } catch (error) {
      // Stopped on purpose: keep whatever was written, show no error.
      if (!signal.aborted) set({ error: errorMessage(error) });
    } finally {
      // Only if no newer request has taken over in the meantime.
      if (inFlight?.signal === signal) {
        inFlight = null;
        set({ status: 'idle' });
      }
    }
  }

  /** Stops any reply in progress, as part of switching conversation. */
  function abandon() {
    inFlight?.abort();
    inFlight = null;
  }

  return {
    ...EMPTY,
    isOpen: false,
    view: 'chat',

    open: () => set({ isOpen: true }),
    // Closing only hides the panel: a reply being written carries on, and
    // the conversation is still there when the panel is opened again.
    close: () => set({ isOpen: false }),
    showHistory: () => set({ view: 'history' }),
    showChat: () => set({ view: 'chat' }),

    send: async (text) => {
      const content = text.trim();
      if (!content || get().status !== 'idle') return;
      set((state) => ({
        view: 'chat',
        messages: [
          ...state.messages,
          { id: crypto.randomUUID(), role: 'user', content, tools: [] },
        ],
      }));
      await requestReply(content);
    },

    retry: async () => {
      const { messages, status } = get();
      if (status !== 'idle') return;
      const lastQuestion = messages.findLast(
        (message) => message.role === 'user'
      );
      if (!lastQuestion) return;
      // Drop a half-written reply, so the answer starts afresh.
      if (messages.at(-1)?.role === 'assistant') {
        set({ messages: messages.slice(0, -1) });
      }
      await requestReply(lastQuestion.content);
    },

    stop: () => inFlight?.abort(),

    reset: () => {
      abandon();
      set({ ...EMPTY, view: 'chat' });
    },

    loadConversation: async (id) => {
      abandon();
      set({ ...EMPTY, view: 'chat', status: 'waiting' });
      try {
        const conversation = await fetchConversation(id);
        set({
          conversationId: conversation.id,
          messages: conversation.messages,
          status: 'idle',
        });
      } catch (error) {
        set({ status: 'idle', error: errorMessage(error) });
      }
    },

    loadForScenario: async (scenarioId) => {
      abandon();
      set({ ...EMPTY, view: 'chat' });
      try {
        const [latest] = await fetchConversations(scenarioId);
        if (latest) await get().loadConversation(latest.id);
      } catch {
        // No history is not worth an error: the broker opened a scenario,
        // not the chat. They simply get an empty conversation.
      }
    },
  };
});
