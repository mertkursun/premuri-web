import type { ReactNode } from "react";

export interface Column<T> {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  isNumber?: boolean;
}

interface TableProps<T> {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Shown after the last row, inside the part that scrolls. */
  end?: ReactNode;
}

/** The console's table; the first column names the row. */
export function Table<T>({ caption, columns, rows, rowKey, end }: TableProps<T>) {
  return (
    <div className="pc-table-scroll">
      <table className="pc-table">
        <caption className="pc-sr">{caption}</caption>
        <thead>
          <tr>{columns.map((column) => <th key={column.id} scope="col">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column, index) => {
                const className = column.isNumber ? "pc-num" : undefined;
                return index === 0
                  ? <th key={column.id} scope="row" className={className}>{column.cell(row)}</th>
                  : <td key={column.id} className={className}>{column.cell(row)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {end}
    </div>
  );
}
