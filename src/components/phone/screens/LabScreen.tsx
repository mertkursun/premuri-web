import { FileText, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

const FINDINGS = [
  { key: "f1", tone: "ok" }, { key: "f2", tone: "danger" }, { key: "f3", tone: "warn" },
] as const;

/** Document detail of a lab result with the AI analysis card: overview, one row per finding, the app's disclaimer. */
export default function LabScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell>
      <StackHeader title={t("lab.title")} />
      <div className="a-card">
        <div className="app__row">
          <IconBox icon={FileText} />
          <span className="t-line"><span className="app__heading">{t("lab.doc")}</span><span className="app__caption">{t("lab.uploaded")}</span></span>
        </div>
      </div>
      <div className="a-card t-lab">
        <div className="app__row"><span className="app__grow app__heading">{t("lab.analysis")}</span><Chip tone="soft">{t("lab.ai")}</Chip></div>
        <span className="t-lab__text">{t("lab.overview")}</span>
        {FINDINGS.map(({ key, tone }) => (
          <div key={key} className="t-rowline">
            <span className="app__grow t-line"><span className="app__caption">{t(`lab.${key}`)}</span><span className="app__strong">{t(`lab.${key}v`)}</span></span>
            <span className={`t-lab__status t-lab__status--${tone}`}>{t(`lab.${key}s`)}</span>
          </div>
        ))}
        <span className="t-lab__warn"><TriangleAlert />{t("lab.disclaimer")}</span>
      </div>
    </AppShell>
  );
}
