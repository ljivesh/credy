import type { ChatMessage, ChatToolName } from '@credy/schemas';
import { create } from 'zustand';
import { ApiError, streamChat } from '@/lib/api';
import { useScenarioStore } from './scenario-store';

/** One use of a tool by the assistant while writing a reply. */
export interface ToolUse {
  id: string;
  name: ChatToolName;
  status: 'started' | 'finished' | 'failed';
}

/** A message on screen. The id is only for React's list keys. */
export interface DisplayMessage extends ChatMessage {
  id: string;
  /** The tools the assistant used for this reply, in order. */
  tools?: ToolUse[];
}

interface ChatState {
  messages: DisplayMessage[];
  /**
   * idle: ready for a message. waiting: sent, nothing back yet.
   * streaming: the reply is arriving.
   */
  status: 'idle' | 'waiting' | 'streaming';
  /** Why the last reply failed, if it did. */
  error: string | null;
  /** Whether the side panel with the conversation is showing. */
  isOpen: boolean;

  open: () => void;
  close: () => void;
  send: (text: string) => Promise<void>;
  /** Asks again for a reply to the last message, after a failure. */
  retry: () => Promise<void>;
  /** Stops the reply being written and keeps what has arrived. */
  stop: () => void;
  /** Starts a new, empty conversation. */
  reset: () => void;
}

// The request in flight, if any. Outside the store: it is not something
// to render.
let inFlight: AbortController | null = null;

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'You have been signed out. Sign in again.';
    if (error.status === 503) return 'The assistant is not set up yet.';
    // 200: an error event from inside the stream, already worded for people.
    if (error.status === 200) return error.message;
  }
  return 'The assistant could not answer. Try again.';
}

// Kept in memory only: the conversation survives moving between pages, not
// a reload. The API stores no chat history.
export const useChatStore = create<ChatState>()((set, get) => {
  /** Requests a reply to the messages already in the store. */
  async function requestReply() {
    // Only text goes back to the API. A reply that was stopped before any
    // text arrived has nothing to send.
    const history = get()
      .messages.filter((message) => message.content.trim())
      .map(({ role, content }) => ({ role, content }));
    // The client last calculated in the Calculator, if there is one, so
    // the assistant knows who "this client" is.
    const client = useScenarioStore.getState().inputs ?? undefined;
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
        { messages: history, client },
        (event) => {
          if (event.type === 'delta') {
            reply.content += event.text;
          } else {
            // `started` adds the tool; `finished` / `failed` update it.
            const { type: _type, ...tool } = event;
            reply.tools = [
              ...(reply.tools ?? []).filter((used) => used.id !== tool.id),
              tool,
            ];
          }
          set((state) => ({
            status: 'streaming',
            // Replace the reply if it is already shown, otherwise add it.
            messages: [
              ...state.messages.filter((message) => message.id !== reply.id),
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
      inFlight = null;
      set({ status: 'idle' });
    }
  }

  return {
    messages: [],
    status: 'idle',
    error: null,
    isOpen: false,

    open: () => set({ isOpen: true }),
    // Closing only hides the panel: a reply being written carries on, and
    // the conversation is still there when the panel is opened again.
    close: () => set({ isOpen: false }),

    send: async (text) => {
      const content = text.trim();
      if (!content || get().status !== 'idle') return;
      set((state) => ({
        messages: [
          ...state.messages,
          { id: crypto.randomUUID(), role: 'user', content },
        ],
      }));
      await requestReply();
    },

    retry: async () => {
      const { messages, status } = get();
      if (status !== 'idle' || messages.length === 0) return;
      // Drop a half-written reply, so the model answers the question afresh.
      if (messages.at(-1)?.role === 'assistant') {
        set({ messages: messages.slice(0, -1) });
      }
      await requestReply();
    },

    stop: () => inFlight?.abort(),

    reset: () => {
      inFlight?.abort();
      set({ messages: [], status: 'idle', error: null });
    },
  };
});
