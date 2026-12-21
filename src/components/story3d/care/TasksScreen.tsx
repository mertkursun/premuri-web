import { CalendarClock, Plus, Repeat, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, StackHeader } from "../../phone/app/kit";
import { Segmented } from "../../phone/app/widgets";
import "../../phone/screens/story.css";
import "./careScreens.css";

type Who = "ayse" | "mehmet" | "selin" | null;
interface TaskRow { key: string; who: Who; repeats: boolean }

const SLOT: Record<Exclude<Who, null>, number> = { ayse: 0, mehmet: 1, selin: 2 };
const SECTIONS: readonly { key: string; rows: readonly TaskRow[] }[] = [
  { key: "tomorrow", rows: [{ key: "pharmacy", who: "selin", repeats: false }, { key: "walk", who: null, repeats: true }] },
  { key: "upcoming", rows: [{ key: "shopping", who: "ayse", repeats: true }, { key: "friends", who: "mehmet", repeats: true }] },
];

/** Tasks (app/(tabs)/tasks.tsx, TaskRow): segments, sections by day, a row per task with its time, repeat and assignee. */
export default function TasksScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("tasks.title")} trailing={Plus} />
      <Segmented items={[t("tasks.all"), t("tasks.mine"), t("tasks.done")]} active={0} />
      {SECTIONS.map(({ key, rows }) => (
        <div key={key} className="t-group">
          <p className="c-section">{t(`tasks.${key}`)}</p>
          <div className="a-card c-tasks">
            {rows.map((row) => (
              <div key={row.key} className="c-task">
                <span className="c-task__tile"><CalendarClock /></span>
                <span className="app__grow t-line">
                  <span className="app__strong">{t(`tasks.${row.key}`)}</span>
                  <span className="t-sub">{t(`tasks.${row.key}When`)}{row.repeats ? <><Repeat />{t(`tasks.${row.key}Repeat`)}</> : null}</span>
                </span>
                {row.who ? <Avatar name={t(`tasks.${row.who}`)} slot={SLOT[row.who]} /> : <span className="c-task__all" title={t("tasks.everyone")}><Users /></span>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </AppShell>
  );
}
