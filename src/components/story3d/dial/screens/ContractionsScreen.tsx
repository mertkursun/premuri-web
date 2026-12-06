import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const ROWS = ["r1", "r2", "r3"] as const;

/** Contraction timer: the last hour and the latest contractions; once `live`, the notice that they have become regular and the button that tells the chosen people. */
export default function ContractionsScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.timer.title")} />
      <div className="a-card t-line c-gap"><span className="app__caption">{t("screen.timer.lastHour")}</span><span className="app__heading">{t("screen.timer.summary")}</span></div>
      {live ? (
        <>
          <div className="a-card t-line c-gap c-notice">
            <span className="app__heading">{t("screen.timer.noticeTitle")}</span>
            <span>{t("screen.timer.noticeBody")}</span>
            <span className="app__caption">{t("screen.timer.source")}</span>
          </div>
          <div className="a-btn a-btn--glow">{t("screen.timer.notify")}</div>
          <span className="app__caption c-pad">{t("screen.timer.notifyTo")}</span>
          <div className="a-btn a-btn--soft">{t("screen.timer.keep")}</div>
        </>
      ) : (
        <>
          <div className="a-card">
            {ROWS.map((key) => (
              <div key={key} className="t-rowline"><span className="app__grow app__strong">{t(`screen.timer.${key}`)}</span><span className="app__caption">{t(`screen.timer.${key}sub`)}</span></div>
            ))}
          </div>
          <div className="a-btn">{t("screen.timer.start")}</div>
        </>
      )}
    </AppShell>
  );
}
