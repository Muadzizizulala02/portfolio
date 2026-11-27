function isIndexOf(length: number, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < length;
}

export function reorder<T extends { id: string }>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  const next = [...items];
  if (!isIndexOf(items.length, fromIndex) || !isIndexOf(items.length, toIndex)) return next;
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) next.splice(toIndex, 0, moved);
  return next;
}
