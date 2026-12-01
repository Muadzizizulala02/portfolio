// `above` and `height` are in column widths, so CSS can turn them into lengths at any screen size.
export type MasonrySlot = { column: number; above: number; row: number };
export type MasonryColumn = { height: number; count: number };

export function layoutMasonry(
  aspects: readonly number[],
  columns: number,
): { slots: MasonrySlot[]; columns: MasonryColumn[] } {
  const filled: MasonryColumn[] = Array.from({ length: columns }, () => ({
    height: 0,
    count: 0,
  }));
  const slots = aspects.map((aspect) => {
    const shortest = Math.min(...filled.map((column) => column.height));
    const column = filled.findIndex((candidate) => candidate.height === shortest);
    const { height, count } = filled[column]!;
    filled[column] = { height: height + aspect, count: count + 1 };
    return { column, above: height, row: count };
  });
  return { slots, columns: filled };
}
