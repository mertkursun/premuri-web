import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useDisplayPreferences, type Density } from "../../hooks/preferences";
import { useRowWindow } from "../../hooks/useRowWindow";
import type { SortState } from "../../lib/overviewModel";

/** Kept equal to --pc-row-h in tokens.css. */
const ROW_HEIGHTS: Record<Density, number> = { comfortable: 56, compact: 44 };

export interface Column<T, S extends string = string> {
  id: string;
  header: string;
  render: (row: T) => ReactNode;
  /** The cell that names the row (`th scope="row"`). */
  isRowHeader?: boolean;
  /** Hides the header text visually, for action columns. */
  isHeaderHidden?: boolean;
  sortId?: S;
}

interface DataTableProps<T, S extends string> {
  caption: string;
  columns: readonly Column<T, S>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  sort?: SortState<S> | null;
  onSort?: (id: S) => void;
}

const SORT_ICON = { ascending: ArrowUp, descending: ArrowDown } as const;

/** While focus is inside the body the order is frozen: values update, but no row moves away under the keyboard. */
function holdOrder<T>(rows: readonly T[], held: readonly string[] | null, rowKey: (row: T) => string): readonly T[] {
  if (!held) return rows;
  const byKey = new Map(rows.map((row) => [rowKey(row), row]));
  const kept = held.flatMap((key) => byKey.get(key) ?? []);
  const known = new Set(held);
  return [...kept, ...rows.filter((row) => !known.has(rowKey(row)))];
}

/** The console's table: sticky header, fixed-height rows, windowed when long. Rows are never one big click target. */
export function DataTable<T, S extends string = string>({ caption, columns, rows, rowKey, sort = null, onSort }: DataTableProps<T, S>) {
  const scroller = useRef<HTMLDivElement>(null);
  const rowHeight = ROW_HEIGHTS[useDisplayPreferences().density];
  const [held, setHeld] = useState<readonly string[] | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const ordered = holdOrder(rows, held, rowKey);
  const pinned = focused === null ? -1 : ordered.findIndex((row) => rowKey(row) === focused);
  const { start, end } = useRowWindow(scroller, ordered.length, rowHeight, pinned);
  const spacer = (count: number) => (count > 0 ? <tr aria-hidden="true"><td colSpan={columns.length} style={{ height: count * rowHeight, padding: 0 }} /></tr> : null);
  return (
    <div className="pc-table-scroll" ref={scroller}>
      <table className="pc-table" aria-rowcount={ordered.length + 1}>
        <caption className="pc-sr">{caption}</caption>
        <thead>
          <tr aria-rowindex={1}>
            {columns.map((column) => (
              <HeaderCell key={column.id} column={column} sort={sort} onSort={onSort} />
            ))}
          </tr>
        </thead>
        <tbody
          onFocus={(event) => {
            setHeld((current) => current ?? ordered.map(rowKey));
            setFocused(event.target.closest("tr")?.dataset.key ?? null);
          }}
          onBlur={(event) => {
            if (event.currentTarget.contains(event.relatedTarget)) return;
            setHeld(null);
            setFocused(null);
          }}
        >
          {spacer(start)}
          {ordered.slice(start, end).map((row, index) => (
            <tr key={rowKey(row)} data-key={rowKey(row)} aria-rowindex={start + index + 2}>
              {columns.map((column) =>
                column.isRowHeader ? (
                  <th key={column.id} scope="row">{column.render(row)}</th>
                ) : (
                  <td key={column.id}>{column.render(row)}</td>
                ),
              )}
            </tr>
          ))}
          {spacer(ordered.length - end)}
        </tbody>
      </table>
    </div>
  );
}

function HeaderCell<T, S extends string>({ column, sort, onSort }: { column: Column<T, S>; sort: SortState<S> | null; onSort?: (id: S) => void }) {
  const { sortId } = column;
  if (!sortId || !onSort) {
    return <th scope="col">{column.isHeaderHidden ? <span className="pc-sr">{column.header}</span> : column.header}</th>;
  }
  const direction = sort?.id === sortId ? sort.direction : null;
  const Icon = direction ? SORT_ICON[direction] : ArrowUpDown;
  return (
    <th scope="col" aria-sort={direction ?? "none"}>
      <button type="button" className="pc-table__sort" onClick={() => onSort(sortId)}>
        {column.header}
        <Icon size={14} aria-hidden="true" />
      </button>
    </th>
  );
}
