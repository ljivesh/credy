// From prompt-kit (https://www.prompt-kit.com/docs/markdown). Changed: the
// syntax-highlighted code block (shiki) is replaced with a plain one, since
// this assistant talks about loans, not code; and the elements are styled
// here, because the project has no Tailwind typography plugin.
import { marked } from 'marked';
import { memo, useId, useMemo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

export type MarkdownProps = {
  children: string;
  id?: string;
  className?: string;
  components?: Partial<Components>;
};

/** Splits markdown into its top-level blocks (paragraphs, lists, ...). */
function parseMarkdownIntoBlocks(markdown: string): string[] {
  const tokens = marked.lexer(markdown);
  return tokens.map((token) => token.raw);
}

const INITIAL_COMPONENTS: Partial<Components> = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>
  ),
  h1: ({ children }) => (
    <h3 className="mt-4 mb-2 font-semibold text-base">{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className="mt-4 mb-2 font-semibold text-base">{children}</h3>
  ),
  h3: ({ children }) => <h3 className="mt-3 mb-1 font-semibold">{children}</h3>,
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2 dark:text-blue-400"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg border">
      {/* Every cell has a line under it except in the last row. */}
      <table className="w-full text-sm [&_tr:last-child_td]:border-b-0">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b bg-muted/50 px-3 py-2 text-left font-medium">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border-b px-3 py-2">{children}</td>,
  code: ({ children }) => (
    <code className="rounded-sm bg-muted px-1 font-mono text-sm">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-lg border bg-muted/50 p-3 text-sm [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
};

// Each block is memoised on its text. While a reply streams in, only the
// last block changes, so the earlier ones are not parsed again.
const MemoizedMarkdownBlock = memo(
  function MarkdownBlock({
    content,
    components = INITIAL_COMPONENTS,
  }: {
    content: string;
    components?: Partial<Components>;
  }) {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    );
  },
  function propsAreEqual(prevProps, nextProps) {
    return prevProps.content === nextProps.content;
  }
);

MemoizedMarkdownBlock.displayName = 'MemoizedMarkdownBlock';

function MarkdownComponent({
  children,
  id,
  className,
  components = INITIAL_COMPONENTS,
}: MarkdownProps) {
  const generatedId = useId();
  const blockId = id ?? generatedId;
  const blocks = useMemo(() => parseMarkdownIntoBlocks(children), [children]);

  return (
    <div className={cn('leading-relaxed', className)}>
      {blocks.map((block, index) => (
        <MemoizedMarkdownBlock
          // biome-ignore lint/suspicious/noArrayIndexKey: blocks only ever grow at the end while streaming, so the index is a stable identity
          key={`${blockId}-block-${index}`}
          content={block}
          components={components}
        />
      ))}
    </div>
  );
}

const Markdown = memo(MarkdownComponent);
Markdown.displayName = 'Markdown';

export { Markdown };
