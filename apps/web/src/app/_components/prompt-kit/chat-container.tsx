'use client';

// From prompt-kit (https://www.prompt-kit.com/docs/chat-container), with
// only the import paths changed.
import { StickToBottom } from 'use-stick-to-bottom';
import { cn } from '@/lib/utils';

export type ChatContainerRootProps = {
  children: React.ReactNode;
  className?: string;
} & React.HTMLAttributes<HTMLDivElement>;

export type ChatContainerContentProps = {
  children: React.ReactNode;
  className?: string;
} & React.HTMLAttributes<HTMLDivElement>;

/**
 * The scrolling area of a chat. It stays pinned to the newest message while
 * a reply streams in, unless the reader has scrolled up.
 */
function ChatContainerRoot({
  children,
  className,
  ...props
}: ChatContainerRootProps) {
  return (
    <StickToBottom
      className={cn('flex overflow-y-auto', className)}
      resize="smooth"
      initial="instant"
      role="log"
      {...props}
    >
      {children}
    </StickToBottom>
  );
}

function ChatContainerContent({
  children,
  className,
  ...props
}: ChatContainerContentProps) {
  return (
    <StickToBottom.Content
      className={cn('flex w-full flex-col', className)}
      {...props}
    >
      {children}
    </StickToBottom.Content>
  );
}

export { ChatContainerContent, ChatContainerRoot };
