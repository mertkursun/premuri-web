import { create } from "qrcode";
import { useMemo } from "react";

/** Quartile correction: a wristband bends and wears, and a 64-character code still fits a small symbol. */
const CORRECTION = "Q";
/** The empty border the standard asks for, in modules. */
const QUIET = 4;

/** One closed run per row of dark modules, so the symbol is a single path however many modules it has. */
function pathOf(size: number, isDark: (row: number, column: number) => boolean): string {
  const runs: string[] = [];
  for (let row = 0; row < size; row += 1) {
    let column = 0;
    while (column < size) {
      if (!isDark(row, column)) {
        column += 1;
        continue;
      }
      const start = column;
      while (column < size && isDark(row, column)) column += 1;
      runs.push(`M${start + QUIET} ${row + QUIET}h${column - start}v1h-${column - start}z`);
    }
  }
  return runs.join("");
}

interface QrSvgProps {
  /** What a scanner reads: exactly this text, nothing added. */
  value: string;
  /** What a screen reader says instead of the symbol. Never the value. */
  label: string;
}

/** A QR symbol drawn in the browser as inline SVG. The value goes into no attribute, no URL and no image request. */
export function QrSvg({ value, label }: QrSvgProps) {
  const symbol = useMemo(() => {
    const { modules } = create(value, { errorCorrectionLevel: CORRECTION });
    return { side: modules.size + QUIET * 2, path: pathOf(modules.size, (row, column) => modules.get(row, column) === 1) };
  }, [value]);
  return (
    <svg className="pc-band__qr" viewBox={`0 0 ${symbol.side} ${symbol.side}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect className="pc-band__paper" width={symbol.side} height={symbol.side} />
      <path className="pc-band__ink" d={symbol.path} />
    </svg>
  );
}
