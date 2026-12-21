import { Repeat, ShoppingBasket, Scale, Users, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, StackHeader } from "../app/kit";
import { IconBox, Segmented } from "../app/widgets";
import "./screens.css";
import "./story.css";
import "./babyScreens.css";

const SEGMENTS = ["all", "mine", "done"] as const;

interface TaskRow {
  key: string;
  icon: LucideIcon;
  /** Assignee (`slot` picks the person colour); null = everyone. */
  who: { name: string; slot: number } | null;
  repeats: boolean;
}

const TODAY: readonly TaskRow[] = [
  { key: "t1", icon: ShoppingBasket, who: { name: "Can", slot: 1 }, repeats: false },
  { key: "t2", icon: ShoppingBasket, who: { name: "Can", slot: 1 }, repeats: false },
];
const UPCOMING: readonly TaskRow[] = [
  { key: "t3", icon: ShoppingBasket, who: { name: "Elif", slot: 0 }, repeats: true },
  { key: "t4", icon: Scale, who: null, repeats: true },
];

function Task({ row, isNew }: { row: TaskRow; isNew: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <div className={isNew ? "t-rowline t-task t-new" : "t-rowline t-task"}>
      <IconBox icon={row.icon} />
      <span className="app__grow t-line">
        <span className="app__strong">{t(`babyTasks.${row.key}`)}</span>
        <span className="t-task__meta">
          <span className="app__caption">{t(`babyTasks.${row.key}when`)}</span>
          {row.repeats ? <span className="t-sub"><Repeat />{t(`babyTasks.${row.key}repeat`)}</span> : null}
        </span>
      </span>
      {row.who ? <Avatar name={row.who.name} slot={row.who.slot} /> : <span className="a-avatar t-task__all"><Users /></span>}
    </div>
  );
}

/** Group tasks (the app's Tasks list): segments, today and upcoming sections, the assignee on the right, the repeat on the second line. `live`: the new task lands at the top. */
export default function BabyTasksScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyTasks.title")} />
      <Segmented items={SEGMENTS.map((key) => t(`babyTasks.${key}`))} active={0} />
      <p className="t-section">{t("babyTasks.today")}</p>
      <div className="a-card">{TODAY.map((row, index) => <Task key={row.key} row={row} isNew={live && index === 0} />)}</div>
      <p className="t-section">{t("babyTasks.upcoming")}</p>
      <div className="a-card">{UPCOMING.map((row) => <Task key={row.key} row={row} isNew={false} />)}</div>
    </AppShell>
  );
}
