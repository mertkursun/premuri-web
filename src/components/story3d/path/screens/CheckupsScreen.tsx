import { ChevronRight, ScanLine, Stethoscope, TestTube } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip, IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** A few rows of the Turkish sample schedule around week 12: item key, its icon (by kind) and its state chip. */
const ROWS = [
  ["visit1", Stethoscope, "done", "ok"],
  ["nt", ScanLine, "planned", "soft"],
  ["afp", TestTube, "soon", "sunk"],
  ["visit2", Stethoscope, "later", "sunk"],
] as const;

/** Check-up schedule: the country's schedule by trimester, today marked, each check-up with its state; the source at the foot. */
export default function CheckupsScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.checkups.title")} />
      <span className="app__caption c-pad">{t("screen.checkups.intro")}</span>
      <span className="app__strong c-pad p-today">{t("screen.checkups.today")}</span>
      {ROWS.map(([key, icon, state, tone]) => (
        <div key={key} className="a-card c-mode">
          <IconBox icon={icon} />
          <span className="app__grow t-line">
            <span className="app__strong">{t(`screen.checkups.rows.${key}.title`)}</span>
            <span className="p-meta"><span className="app__caption">{t(`screen.checkups.rows.${key}.weeks`)}</span><Chip tone={tone}>{t(`screen.checkups.states.${state}`)}</Chip></span>
          </span>
          <ChevronRight className="p-chev" />
        </div>
      ))}
      <span className="app__caption c-pad">{t("screen.checkups.source")}</span>
    </AppShell>
  );
}
