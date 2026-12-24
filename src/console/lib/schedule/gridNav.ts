/** Arrow-key travel in the schedule grid: `grid[row][column]` holds the keys of a cell's buttons, top to bottom. */
export type GridItems = readonly (readonly (readonly string[])[])[];
export type ArrowKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
export const isArrow = (key: string): key is ArrowKey => key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";

/** The button an arrow key leads to; cells without a button are stepped over. Null at the edge. */
export function nextItem(grid: GridItems, current: string, key: ArrowKey): string | null {
  const row = grid.findIndex((cells) => cells.some((items) => items.includes(current)));
  const column = grid[row]?.findIndex((items) => items.includes(current)) ?? -1;
  if (row < 0 || column < 0) return null;
  const inCell = grid[row]?.[column] ?? [];
  const index = inCell.indexOf(current);
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const cells = grid[row] ?? [];
    const side = key === "ArrowRight" ? cells.slice(column + 1) : cells.slice(0, column).reverse();
    return side.find((items) => items.length > 0)?.[0] ?? null;
  }
  const inside = inCell[index + (key === "ArrowDown" ? 1 : -1)];
  if (inside) return inside;
  const rows = key === "ArrowDown" ? grid.slice(row + 1) : grid.slice(0, row).reverse();
  const items = rows.map((cells) => cells[column] ?? []).find((cell) => cell.length > 0) ?? [];
  return (key === "ArrowDown" ? items[0] : items[items.length - 1]) ?? null;
}

/** The cell a keyboard move aims at next, clamped to the grid. */
export function nextCell(rows: readonly string[], days: readonly string[], from: { row: string; day: string }, key: ArrowKey): { row: string; day: string } {
  const clamp = (value: number, size: number) => Math.min(Math.max(value, 0), size - 1);
  const row = clamp(rows.indexOf(from.row) + (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0), rows.length);
  const day = clamp(days.indexOf(from.day) + (key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0), days.length);
  return { row: rows[row] ?? from.row, day: days[day] ?? from.day };
}
