import { useTranslation } from "react-i18next";
import { APP_STORE_URL, ROUTES } from "../../../config/site";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { Notice } from "../ui/Notice";
import type { NoticeSpec } from "./notices";
import { siteHref } from "../../routes/host";

/** Renders a `NoticeSpec` with its optional action link. */
export function SpecNotice({ spec }: { spec: NoticeSpec }) {
  const { t } = useTranslation("console");
  const action =
    spec.action === "reset" ? (
      <ConsoleLink className="pc-btn pc-btn--soft pc-btn--sm" to={PATHS.forgot}>
        {t("notice.resetCta")}
      </ConsoleLink>
    ) : spec.action === "getApp" ? (
      <a className="pc-link" href={APP_STORE_URL || siteHref(ROUTES.home)}>
        {t("notice.getApp")}
      </a>
    ) : undefined;
  return (
    <Notice tone={spec.tone} icon={spec.icon} action={action}>
      {t(spec.messageKey)}
    </Notice>
  );
}
