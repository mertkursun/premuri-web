import { CalendarDays, CheckCheck, FileText, HeartPulse, Pill, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader, type Space } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

const STATS: readonly { key: string; value: string; icon: LucideIcon }[] = [
  { key: "meds", value: "3", icon: Pill }, { key: "doses", value: "86", icon: CheckCheck },
  { key: "vitals", value: "41", icon: HeartPulse }, { key: "visits", value: "2", icon: CalendarDays },
];

/** Status report: the last 30 days in four numbers, the sections to include, one button for the PDF. */
export default function ReportScreen({ space = "care" }: { live?: boolean; space?: Space }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space={space}>
      <StackHeader title={t("report.title")} />
      <span className="app__caption" style={{ paddingInline: "calc(var(--u) * 6)" }}>{t("report.sub")}</span>
      <div className="a-card t-report">
        <div className="app__row">
          <IconBox icon={FileText} />
          <span className="t-line"><span className="app__heading">{t("report.period")}</span><span className="app__caption">{t("report.range")}</span></span>
        </div>
        <Chip tone="soft">{t(space === "personal" ? "report.patientSolo" : "report.patient")}</Chip>
        <div className="t-stats">
          {STATS.map(({ key, value, icon: Icon }) => (
            <span key={key} className="t-stat"><Icon /><span className="app__num">{value}</span><span className="app__caption">{t(`report.${key}`)}</span></span>
          ))}
        </div>
      </div>
      <div className="a-card">
        <div className="app__row"><span className="app__grow app__heading">{t("report.include")}</span><Chip tone="soft">{t("report.count")}</Chip></div>
        <div className="t-rowline">
          <span className="app__grow t-line">{t("report.s1")}<span className="app__caption">{t("report.s1v")}</span></span>
          <span className="t-toggle" />
        </div>
      </div>
      <div className="a-btn a-btn--glow"><FileText />{t("report.share")}</div>
    </AppShell>
  );
}
