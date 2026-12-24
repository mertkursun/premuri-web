import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDelayed } from "../../hooks/useDelayed";
import type { OrgError } from "../../services/errors";
import { Button } from "./Button";
import { Notice } from "./Notice";

/** A failed write: what happened and the way out, plus the database code for support. */
export function OrgErrorNotice({ error, action }: { error: OrgError; action?: ReactNode }) {
  const { t } = useTranslation("console");
  return (
    <Notice tone="error" action={action}>
      {t(error.messageKey)}
      {error.code === "UNKNOWN" && error.dbCode ? <span className="pc-notice__code">{t("errors.detail", { code: error.dbCode })}</span> : null}
    </Notice>
  );
}

/** A failed read, with a retry. */
export function LoadError({ error, onRetry }: { error: OrgError; onRetry: () => void }) {
  const { t } = useTranslation("console");
  return (
    <OrgErrorNotice
      error={error}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      }
    />
  );
}

interface EmptyStateProps { icon: LucideIcon; title: string; body?: string; action?: ReactNode; tone?: "plain" | "success" }

/** What this place is for, how it fills up, and one action (DESIGN-CONSOLE §8.0). */
export function EmptyState({ icon: Icon, title, body, action, tone = "plain" }: EmptyStateProps) {
  return (
    <div className={`pc-empty pc-empty--${tone}`}>
      <span className="pc-empty__icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h3 className="pc-empty__title">{title}</h3>
      {body ? <p className="pc-empty__body">{body}</p> : null}
      {action}
    </div>
  );
}

const SKELETON_ROWS = 8;

/** Static blocks in real row height; announced once (§13.9). */
export function SkeletonRows({ rows = SKELETON_ROWS }: { rows?: number }) {
  const { t } = useTranslation("console");
  const isShown = useDelayed();
  return (
    <div className="pc-skeleton" aria-busy="true">
      <p className="pc-sr" role="status">
        {t("common.loading")}
      </p>
      {isShown ? Array.from({ length: rows }, (_, index) => <span key={index} className="pc-skeleton__row" aria-hidden="true" />) : null}
    </div>
  );
}
