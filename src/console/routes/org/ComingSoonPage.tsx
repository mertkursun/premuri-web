import { Hourglass, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

/** Placeholder for screens of later tasks (E31–E42): what the page is, and a way back. */
export function ComingSoonPage({ pageTitle, icon: Icon = Hourglass, isHome }: { pageTitle: string; icon?: LucideIcon; isHome: boolean }) {
  const { t } = useTranslation("console");
  return (
    <section className="pc-card pc-empty" aria-labelledby="soon-title">
      <span className="pc-empty__icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h2 id="soon-title" className="pc-empty__title">
        {t("soon.title")}
      </h2>
      <p className="pc-empty__body">{t("soon.body", { page: pageTitle })}</p>
      {isHome ? null : (
        <ConsoleLink className="pc-btn pc-btn--soft pc-btn--md" to={PATHS.home}>
          {t("soon.back")}
        </ConsoleLink>
      )}
    </section>
  );
}
