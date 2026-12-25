import { Compass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

/** A console address without a page (a mistyped or outdated link): what happened, and a way back. */
export function NotFoundPage() {
  const { t } = useTranslation("console");
  return (
    <section className="pc-card pc-empty" aria-labelledby="not-found-title">
      <span className="pc-empty__icon" aria-hidden="true">
        <Compass size={24} />
      </span>
      <h2 id="not-found-title" className="pc-empty__title">
        {t("notFound.title")}
      </h2>
      <p className="pc-empty__body">{t("notFound.body")}</p>
      <ConsoleLink className="pc-btn pc-btn--soft pc-btn--md" to={PATHS.home}>
        {t("notFound.back")}
      </ConsoleLink>
    </section>
  );
}
