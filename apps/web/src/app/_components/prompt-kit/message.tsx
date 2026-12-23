// From prompt-kit (https://www.prompt-kit.com/docs/message). Kept: Message
// and MessageContent. Left out: the avatar and hover-action parts, which
// this chat does not use.
import { cn } from '@/lib/utils';
import { Markdown } from './markdown';

export type MessageProps = {
  children: React.ReactNode;
  className?: string;
} & React.HTMLAttributes<HTMLDivElement>;

/** One chat message: a row holding its content. */
const Message = ({ children, className, ...props }: MessageProps) => (
  <div className={cn('flex gap-3', className)} {...props}>
    {children}
  </div>
);

export type MessageContentProps = {
  children: React.ReactNode;
  /** Render the text as markdown (for the assistant's replies). */
  markdown?: boolean;
  className?: string;
};

const MessageContent = ({
  children,
  markdown = false,
  className,
}: MessageContentProps) => {
  const classNames = cn(
    'whitespace-normal break-words rounded-lg bg-secondary p-2 text-foreground',
    className
  );

  return markdown ? (
    <Markdown className={classNames}>{children as string}</Markdown>
  ) : (
    <div className={classNames}>{children}</div>
  );
};

export { Message, MessageContent };
