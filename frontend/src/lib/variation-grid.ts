/**
 * Settings grid: rows are references (products, characters…), columns are styles.
 * Each ticked cell is one variation, so the grid decides how many a run makes.
 */
export interface GridAxisItem {
  key: string;
  label: string;
}

export function cellKey(rowKey: string, columnKey: string): string {
  return `${rowKey}|${columnKey}`;
}

export function columnOf(cell: string): string {
  return cell.slice(cell.indexOf('|') + 1);
}

export function allCells(rows: GridAxisItem[], columns: GridAxisItem[]): string[] {
  return rows.flatMap((row) => columns.map((column) => cellKey(row.key, column.key)));
}

/**
 * The cells that will run. `picked` is null until the user touches the grid; then, and
 * whenever every picked cell disappears (its reference or style was removed), the first
 * `max` cells in reading order are used.
 */
export function resolveCells(
  picked: readonly string[] | null,
  rows: GridAxisItem[],
  columns: GridAxisItem[],
  max: number,
): string[] {
  const cells = allCells(rows, columns);
  const kept = picked ? cells.filter((cell) => picked.includes(cell)).slice(0, max) : [];
  return kept.length ? kept : cells.slice(0, max);
}

/** Tick or untick one cell. The last ticked cell stays, and nothing past `max` is added. */
export function toggleCell(selected: readonly string[], cell: string, max: number): string[] {
  if (selected.includes(cell)) {
    return selected.length > 1 ? selected.filter((item) => item !== cell) : [...selected];
  }
  return selected.length < max ? [...selected, cell] : [...selected];
}
