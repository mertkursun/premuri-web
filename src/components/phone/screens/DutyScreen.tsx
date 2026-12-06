import { ChevronLeft, ChevronRight, Lock, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, RoundButton, StackHeader } from "../app/kit";
import "./screens.css";
import "./story.css";

/** Who is on duty each day (Monday first); null = nobody assigned, so everyone is responsible. */
const WEEK: readonly ("ayse" | "mehmet" | null)[] = [null, "ayse", "ayse", "mehmet", "mehmet", null, "ayse"];
const FIRST_DATE = 30;
const DAYS_IN_MONTH = 30;
const TODAY = 3;
const SLOT = { ayse: 0, mehmet: 1 } as const;

const rowClass = (index: number): string => (index < TODAY ? "t-duty t-duty--past" : index === TODAY ? "t-duty t-duty--today" : "t-duty");

/** Duty roster: the week switcher, one card per day (past days locked, today outlined), and the rule below. */
export default function DutyScreen() {
  const { t } = useTranslation("screens");
  const days = t("duty.days", { returnObjects: true }) as string[];
  return (
    <AppShell space="care">
      <StackHeader title={t("duty.title")} />
      <div className="app__row">
        <RoundButton icon={ChevronLeft} />
        <span className="app__grow t-line t-line--centre"><span className="app__heading">{t("duty.range")}</span><span className="app__caption">{t("duty.week")}</span></span>
        <RoundButton icon={ChevronRight} />
      </div>
      {WEEK.map((who, index) => (
        <div key={days[index]} className={rowClass(index)}>
          <span className="t-duty__day">{days[index]}<strong>{((FIRST_DATE + index - 1) % DAYS_IN_MONTH) + 1}</strong></span>
          {who ? <Avatar name={t(`duty.${who}`)} slot={SLOT[who]} /> : <span className="t-duty__icon"><Users /></span>}
          <span className="app__grow">{who ? t(`duty.${who}`) : t("duty.everyone")}</span>
          {index < TODAY ? <Lock className="a-row__chev" /> : <ChevronRight className="a-row__chev" />}
        </div>
      ))}
      <span className="app__caption">{t("duty.explain")}</span>
    </AppShell>
  );
}
