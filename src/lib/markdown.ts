import "server-only";
import rehypeShiki from "@shikijs/rehype";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { rehypeDemoteHeadings } from "./markdown-headings";

// Sanitize runs before Shiki because Shiki emits inline styles the sanitizer would strip.
// lazy + empty langs loads grammars on demand; unknown languages fall back to plain text.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeDemoteHeadings)
  .use(rehypeSanitize)
  .use(rehypeShiki, {
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    langs: [],
    lazy: true,
    fallbackLanguage: "text",
  })
  .use(rehypeStringify)
  .freeze();

export async function renderMarkdown(md: string): Promise<string> {
  const file = await processor.process(md);
  return String(file);
}
