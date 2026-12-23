import { ARCS } from "./format";

/** Logo A · Halka: three arcs = the care team, the dot = the person cared for. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="pc-mark" viewBox="0 0 48 48" width={size} height={size} fill="none" strokeWidth={6} strokeLinecap="round" aria-hidden="true">
      {ARCS.map((d, index) => (
        <path key={d} d={d} className={`pc-arc pc-arc--${index + 1}`} />
      ))}
      <circle cx="24" cy="24" r="5" className="pc-mark__dot" />
    </svg>
  );
}
