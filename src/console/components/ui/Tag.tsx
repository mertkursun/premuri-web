import type { ReactNode } from "react";

export type TagTone = "neutral" | "success" | "warning" | "danger" | "primary";

export function Tag({ tone = "neutral", children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={`pc-tag pc-tag--${tone}`}>{children}</span>;
}
