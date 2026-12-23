import { ShieldOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ConsoleRole } from "../../types/org";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

/** A page the role may not see, reached by address (DESIGN-CONSOLE §8.0 "Yetki"). */
export function ForbiddenPage({ allowed }: { allowed: readonly ConsoleRole[] }) {
  const { t } = useTranslation("console");
  const isOwnerOnly = allowed.length === 1 && allowed[0] === "owner";
  return (
    <section className="pc-card pc-empty" aria-labelledby="forbidden-title">
      <span className="pc-empty__icon" aria-hidden="true">
        <ShieldOff size={24} />
      </span>
      <h2 id="forbidden-title" className="pc-empty__title">
        {t("forbidden.title")}
      </h2>
      <p className="pc-empty__body">{isOwnerOnly ? t("forbidden.bodyOwner") : t("forbidden.body")}</p>
      <ConsoleLink className="pc-btn pc-btn--soft pc-btn--md" to={PATHS.home}>
        {t("forbidden.back")}
      </ConsoleLink>
    </section>
  );
}
