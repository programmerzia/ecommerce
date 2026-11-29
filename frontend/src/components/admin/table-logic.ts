/**
 * Admin toolkit: the pure rules behind DataTable (sorting and selection), kept out of the component so they are
 * unit-tested without a DOM.
 *
 * Sort is one string, the way the API takes it: `name` ascending, `-name` descending, `""` unsorted.
 */

/** Click on a sortable header: unsorted -> ascending -> descending -> unsorted. Another column starts ascending. */
export function nextSort(current: string, sortKey: string): string {
  if (current === sortKey) return `-${sortKey}`;
  if (current === `-${sortKey}`) return "";
  return sortKey;
}

export type SortDirection = "asc" | "desc" | "none";

export function sortDirection(current: string, sortKey: string): SortDirection {
  if (current === sortKey) return "asc";
  if (current === `-${sortKey}`) return "desc";
  return "none";
}

export type RowKey = string | number;

export function toggleKey(selected: RowKey[], key: RowKey): RowKey[] {
  return selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
}

/** Select-all for the rows on screen: clears them when all are selected, otherwise adds the missing ones. Keys on other pages stay. */
export function toggleAll(selected: RowKey[], pageKeys: RowKey[]): RowKey[] {
  const allSelected = pageKeys.length > 0 && pageKeys.every((k) => selected.includes(k));
  if (allSelected) return selected.filter((k) => !pageKeys.includes(k));
  return [...selected, ...pageKeys.filter((k) => !selected.includes(k))];
}

export type SelectionState = "none" | "some" | "all";

export function selectionState(selected: RowKey[], pageKeys: RowKey[]): SelectionState {
  const count = pageKeys.filter((k) => selected.includes(k)).length;
  if (count === 0) return "none";
  return count === pageKeys.length ? "all" : "some";
}
