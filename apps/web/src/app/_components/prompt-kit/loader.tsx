// The "typing" variant of prompt-kit's Loader
// (https://www.prompt-kit.com/docs/loader), rebuilt with Tailwind's own
// bounce animation so it needs no extra keyframes in the Tailwind config.
import { cn } from '@/lib/utils';

/** Three bouncing dots: the assistant is writing. */
export function TypingLoader({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      <span className="sr-only">The assistant is writing</span>
    </div>
  );
}
