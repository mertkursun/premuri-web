import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const VALUES = ["bpd", "hc", "ac", "fl"] as const;

/** Ultrasound detail: the printout is being read; once `live`, the values as a draft to compare with the photo and confirm. */
export default function ScanScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.scan.title")} />
      <div className="c-scan"><span className="c-scan__arc" /><span className="app__caption c-scan__week">{t("screen.scan.week")}</span></div>
      {live ? (
        <>
          <p className="t-section">{t("screen.scan.draftTitle")}</p>
          <span className="app__caption c-pad">{t("screen.scan.draftNotice")}</span>
          <div className="a-card">
            {VALUES.map((key) => (
              <div key={key} className="t-rowline">
                <span className="app__grow t-line"><span className="app__strong">{t(`screen.scan.${key}`)}</span><span className="app__caption">{t("screen.scan.fieldTag")}</span></span>
                <span className="app__num">{t(`screen.scan.${key}Value`)}</span>
              </div>
            ))}
          </div>
          <div className="a-btn a-btn--glow">{t("screen.scan.confirm")}</div>
          <span className="app__caption c-pad">{t("screen.scan.noInterpretation")}</span>
        </>
      ) : (
        <div className="a-card t-line c-gap">
          <span className="app__row c-between"><span className="app__heading">{t("screen.scan.readingTitle")}</span><Chip tone="soft">{t("screen.scan.plan")}</Chip></span>
          <span className="app__caption">{t("screen.scan.readingBody")}</span>
          <span className="t-skel c-skel"><i /><i /></span>
        </div>
      )}
    </AppShell>
  );
}
