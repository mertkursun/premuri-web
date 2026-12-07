import { ChevronRight, Clock, Pill } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import "./screens.css";
import "./story.css";

/**
 * Notifications on the phone of the person on duty: the late dose pinned under "Important" until it is logged, and the push in today's
 * inbox. `live` is the moment after the dose is logged: the pinned row is gone and the inbox row is read.
 */
export default function LateDoseScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("lateDose.title")} />
      {live ? null : (
        <>
          <span className="app__caption">{t("lateDose.important")}</span>
          <div className="t-pinned">
            <Clock />
            <span className="app__grow t-line"><span className="app__strong">{t("lateDose.med")}</span><span className="app__caption">{t("lateDose.late")}</span></span>
            <ChevronRight className="a-row__chev" />
          </div>
          <span className="t-linkrow t-linkrow--end">{t("lateDose.markAll")}</span>
        </>
      )}
      <span className="app__strong t-inbox__day">{t("lateDose.today")}</span>
      <div className={live ? "t-inbox" : "t-inbox t-inbox--unread"}>
        <span className="t-inbox__icon"><Pill /></span>
        <span className="app__grow t-line"><span className="t-inbox__title">{t("lateDose.pushTitle")}</span><span className="app__caption">{t("lateDose.pushBody")}</span></span>
        <span className="t-inbox__when">{t("lateDose.time")}{live ? null : <i />}</span>
      </div>
    </AppShell>
  );
}
