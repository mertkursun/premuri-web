import { TriangleAlert } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { SuggestText } from "../../hooks/useSuggestText";
import type { Item } from "../../lib/suggest/items";

export interface BlockProps {
  item: Item;
  /** What the row does not already say: the person, the patient, or nothing. */
  detail: string;
  text: SuggestText;
  isFailed: boolean;
  /** The staff load page will flag this proposal for short rest. */
  isShortRest: boolean;
  tabIndex?: number;
  onOpen: (item: Item) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

/** Proposal (dashed), recorded shift (flat, not a control) or empty place (warning): told apart by shape and words. */
export function DraftBlock({ item, detail, text, isFailed, isShortRest, tabIndex, onOpen, onKeyDown }: BlockProps) {
  const body = (
    <>
      <span className="pc-num">{item.kind === "empty" ? <TriangleAlert size={14} aria-hidden="true" /> : null}{item.kind === "empty" ? `${text.t("draft.empty")} · ` : ""}{text.hours(item)}</span>
      {detail ? <span className="pc-draft-block__who">{detail}</span> : null}
      {item.kind === "recorded" ? <span className="pc-draft-block__tag">{text.t("draft.recorded")}</span> : null}
      {isShortRest ? <span className="pc-suggest-warn"><TriangleAlert size={12} aria-hidden="true" />{text.t("draft.rest")}</span> : null}
      {isFailed ? <span className="pc-draft-block__failed">{text.t("publish.failedBadge")}</span> : null}
    </>
  );
  if (item.kind === "recorded") {
    return <div className="pc-draft-block pc-draft-block--recorded"><span className="pc-sr">{text.label(item)}</span><span aria-hidden="true" className="pc-draft-block__body">{body}</span></div>;
  }
  return (
    <button type="button" className={`pc-draft-block pc-draft-block--${item.kind}`} data-grid-item={item.id} tabIndex={tabIndex} aria-label={[text.label(item), isShortRest ? text.t("draft.rest") : "", isFailed ? text.t("publish.failedBadge") : ""].filter(Boolean).join(". ")} onClick={() => onOpen(item)} onKeyDown={onKeyDown}>
      {body}
    </button>
  );
}
