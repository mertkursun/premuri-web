import { Apple } from "lucide-react";
import { useTranslation } from "react-i18next";
import { APP_STORE_URL } from "../../config/site";
import "./StoreBadge.css";

interface StoreBadgeProps {
  tone?: "dark" | "light";
  /** Icon-only (mobile nav). */
  isCompact?: boolean;
}

/** App Store button; while APP_STORE_URL is empty it is a "coming soon" badge, not a link. */
export default function StoreBadge({ tone = "dark", isCompact = false }: StoreBadgeProps) {
  const { t } = useTranslation();
  const isLive = APP_STORE_URL !== "";
  const content = (
    <>
      <Apple size={isCompact ? 20 : 26} aria-hidden="true" fill="currentColor" strokeWidth={0} />
      {isCompact ? null : (
        <span className="store__text">
          <span className="store__small">{isLive ? t("store.download") : t("store.soon")}</span>
          <span className="store__big">App Store</span>
        </span>
      )}
    </>
  );
  const label = isLive ? t("store.aria") : t("store.soonAria");
  const cls = `store store--${tone}${isCompact ? " store--compact" : ""}`;
  return isLive ? (
    <a className={cls} href={APP_STORE_URL} aria-label={label}>{content}</a>
  ) : (
    <span className={`${cls} store--soon`} role="img" aria-label={label}>{content}</span>
  );
}
