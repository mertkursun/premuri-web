import { FlaskConical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../auth/orgContext";
import { useOrgScope } from "../../hooks/useOrgScope";

/**
 * Demo organization (gap plan G63, DESIGN-CONSOLE §14.13): above the page, on every page, never closed. Says that the
 * data is sample data, that changes are not saved and when the data is reset (the organization's time zone). Write
 * controls stay as they are; the server answers a write with ORG_DEMO_READ_ONLY.
 */
export function DemoBanner() {
  const { t } = useTranslation("console");
  const { selected } = useOrg();
  const { format } = useOrgScope();
  if (!selected?.isDemo) return null;
  return (
    <div className="pc-shell__banner">
      <div className="pc-demo" role="note" aria-labelledby="pc-demo-title">
        <FlaskConical className="pc-demo__icon" size={20} aria-hidden="true" />
        <p className="pc-demo__text">
          <strong id="pc-demo-title">{t("shell.demo.title")}</strong>
          <span>{t("shell.demo.body")}</span>
          {selected.demoResetsAt ? <span className="pc-num">{t("shell.demo.resets", { time: format.dateTime(selected.demoResetsAt) })}</span> : null}
        </p>
      </div>
    </div>
  );
}
