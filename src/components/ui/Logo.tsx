import { Mark } from "../phone/app/kit";

/** Premuri mark and wordmark. */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="logo" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <Mark size={size} />
      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: size * 0.72, letterSpacing: "-0.03em" }}>
        Premuri
      </span>
    </span>
  );
}
