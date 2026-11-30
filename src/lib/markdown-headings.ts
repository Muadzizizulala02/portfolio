type HastNode = { type: string; tagName?: string; children?: HastNode[] };

const HEADING = /^h([1-6])$/;
const DEEPEST_LEVEL = 6;

function demoteNode(node: HastNode): HastNode {
  const level = Number(HEADING.exec(node.tagName ?? "")?.[1]);
  const tagName = level ? `h${Math.min(level + 1, DEEPEST_LEVEL)}` : node.tagName;
  const children = node.children?.map(demoteNode);
  return { ...node, ...(tagName ? { tagName } : {}), ...(children ? { children } : {}) };
}

// The page template owns the only h1, so Markdown content starts at h2.
export function rehypeDemoteHeadings() {
  return (tree: HastNode): HastNode => demoteNode(tree);
}
