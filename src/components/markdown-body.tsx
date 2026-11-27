type MarkdownBodyProps = {
  html: string;
  className?: string;
};

// Only pass output of renderMarkdown(): it is sanitized, arbitrary HTML here would be an XSS hole.
export function MarkdownBody({ html, className }: MarkdownBodyProps) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
