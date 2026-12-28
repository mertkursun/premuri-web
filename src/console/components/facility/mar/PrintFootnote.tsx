/** The line drawn at the foot of every printed sheet (gaps2.css): what the paper is, who printed it and when. */
export function PrintFootnote({ parts }: { parts: readonly (string | null)[] }) {
  return <p className="pc-report__foot">{parts.filter(Boolean).join(" · ")}</p>;
}
