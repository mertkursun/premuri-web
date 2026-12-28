import { useTranslation } from "react-i18next";
import type { Progress } from "../../hooks/usePublishPlan";
import type { SuggestText } from "../../hooks/useSuggestText";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

interface Props { count: number; empty: number; progress: Progress | null; text: SuggestText; onConfirm: () => void; onClose: () => void }

/** Confirmation first; while the writes run the window cannot be closed. */
export function PublishDialog({ count, empty, progress, text, onConfirm, onClose }: Props) {
  const { t } = text;
  const { t: common } = useTranslation("console");
  return (
    <Dialog title={t("publish.title", { count })} onClose={onClose} isLocked={progress !== null}>
      {progress ? (
        <>
          <p role="status" className="pc-num">{t("publish.running", { done: progress.done, total: progress.total })}</p>
          <progress className="pc-suggest-progress" max={progress.total} value={progress.done} aria-label={t("publish.running", { done: progress.done, total: progress.total })} />
        </>
      ) : (
        <>
          <p>{t("publish.body", { range: text.range, empty })}</p>
          <div className="pc-dialog__actions">
            <Button variant="ghost" onClick={onClose}>{common("common.cancel")}</Button>
            <Button onClick={onConfirm}>{t("draft.publish", { count })}</Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
