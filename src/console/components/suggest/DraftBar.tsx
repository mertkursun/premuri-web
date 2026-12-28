import { ChevronLeft } from "lucide-react";
import type { SuggestText } from "../../hooks/useSuggestText";
import { Button } from "../ui/Button";

interface Props { text: SuggestText; count: number; hasFailed: boolean; blocked: string | null; onBack: () => void; onAgain: () => void; onPublish: () => void }

/** The one filled button is publishing. `blocked`: why it cannot be used right now. */
export function DraftBar({ text, count, hasFailed, blocked, onBack, onAgain, onPublish }: Props) {
  const { t } = text;
  const isOff = blocked !== null || count === 0;
  return (
    <div className="pc-pagebar pc-draftbar">
      <Button variant="ghost" size="sm" onClick={onBack}><ChevronLeft size={16} aria-hidden="true" />{t("draft.back")}</Button>
      <span className="pc-num">{text.range}</span>
      <span className="pc-chip pc-chip--draft">{t("draft.chip")}</span>
      <div className="pc-actions pc-draftbar__actions">
        {blocked ? <span id="draft-blocked" className="pc-caption">{blocked}</span> : null}
        <Button variant="ghost" onClick={onAgain}>{t("draft.again")}</Button>
        <Button className="pc-draftbar__publish" aria-disabled={isOff || undefined} aria-describedby={blocked ? "draft-blocked" : undefined} onClick={() => { if (!isOff) onPublish(); }}>
          {hasFailed ? t("publish.retry") : t("draft.publish", { count })}
        </Button>
      </div>
    </div>
  );
}
