import { CloudOff, Footprints } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** Kick counter: counting (the count, the minutes, the big button); once `live`, ten movements are in and the result card shows. */
export default function KicksScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.kicks.title")} />
      {live ? (
        <>
          <div className="a-card t-line c-gap"><span className="app__heading">{t("screen.kicks.result")}</span></div>
          <div className="a-btn a-btn--soft">{t("screen.kicks.newCount")}</div>
        </>
      ) : (
        <div className="t-line t-line--centre c-gap">
          <span className="p-count"><span className="app__num">{t("screen.kicks.count")}</span><span className="app__caption">{t("screen.kicks.target")}</span></span>
          <span className="app__caption">{t("screen.kicks.elapsed")}</span>
          <span className="p-kick"><Footprints />{t("screen.kicks.button")}</span>
          <span className="app__caption">{t("screen.kicks.hint")}</span>
          <div className="a-btn a-btn--soft">{t("screen.kicks.finish")}</div>
        </div>
      )}
      <span className="t-note c-pad"><CloudOff />{t("screen.kicks.offline")}</span>
      <span className="app__caption c-pad">{t("screen.kicks.pattern")}</span>
      <p className="t-section c-pad">{t("screen.kicks.history")}</p>
      <div className="a-card"><div className="t-rowline"><span className="app__grow app__strong">{t("screen.kicks.earlier")}</span><span className="app__caption">{t("screen.kicks.earlierWhen")}</span></div></div>
    </AppShell>
  );
}
