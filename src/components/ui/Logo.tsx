import { Mark } from "../phone/app/kit";

/** Premuri mark and wordmark; `markSize` lets the mark grow without the wordmark. */
export default function Logo({ size = 32, markSize = size }: { size?: number; markSize?: number }) {
  return (
    <span className="logo" style={{ display: "inline-flex", alignItems: "center", gap: 10, lineHeight: 1 }}>
      <Mark size={markSize} />
      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: size * 0.72, letterSpacing: "-0.03em" }}>
        Premuri
      </span>
    </span>
  );
}
