import { CalendarDays, Check, CircleDot, Clock, Copy, Pencil, Plus, Route, WifiOff } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CopyResult, CopyWeekDialog } from "../../components/schedule/CopyWeek";
import { DraftView } from "../../components/suggest/DraftView";
import { DayRouteView } from "../../components/schedule/DayRouteView";
import { ScheduleGrid } from "../../components/schedule/ScheduleGrid";
import { ShiftDialog } from "../../components/schedule/ShiftDialog";
import { ShiftRecordDialog } from "../../components/schedule/ShiftRecordDialog";
import { WeekBar } from "../../components/schedule/WeekBar";
import { Button } from "../../components/ui/Button";
import { SearchField } from "../../components/ui/SearchField";
import { Segment } from "../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { useCopyWeek } from "../../hooks/useCopyWeek";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useSchedule } from "../../hooks/useSchedule";
import { useShiftMove } from "../../hooks/useShiftMove";
import { useShiftText } from "../../hooks/useShiftText";
import { useSuggest } from "../../hooks/useSuggest";
import { addDays, localDay } from "../../lib/format";
import { toDraft, type ShiftDraft } from "../../lib/schedule/draft";
import { planRows } from "../../lib/schedule/rows";
import { isDay, mondayOf, WEEK_DAYS, weekDays, type ScheduleView } from "../../lib/schedule/week";
import { utcLabel } from "../../lib/schedule/zoned";
import { isLiveShift, type LiveShift, type OrgShift } from "../../types/org";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

const DEFAULT_HOURS = { from: "09:00", to: "13:00" } as const;
const ISTANBUL = "Europe/Istanbul";
interface Editing { draft: ShiftDraft; original: LiveShift | null }

/** `/console/schedule` (E37): `?week=<Monday>&view=carer`, and `?new=<groupId>` opens the form for a patient; `?view=route` is the day route. */
export function SchedulePage() {
  const { query } = useConsoleLocation();
  return query.get("view") === "route" ? <DayRouteView /> : <WeekSchedule />;
}

function WeekSchedule() {
  const { t } = useTranslation("console");
  const { timeZone, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const now = useNow();
  const today = localDay(now, timeZone);
  const view: ScheduleView = query.get("view") === "carer" ? "carer" : "patient";
  const week = query.get("week");
  const monday = mondayOf(isDay(week) ? week : today);
  const newFor = query.get("new");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [record, setRecord] = useState<OrgShift | null>(null);
  const [isCopying, setIsCopying] = useState(false);
  const [search, setSearch] = useState("");
  const schedule = useSchedule(monday);
  const { data } = schedule;
  const text = useShiftText(data);
  const move = useShiftMove(data, view, today, text);
  const copy = useCopyWeek(data, monday, today);

  const show = (next: { week?: string; view?: ScheduleView }) => {
    const nextWeek = next.week ?? monday;
    goTo(withQuery(PATHS.schedule, { week: nextWeek === mondayOf(today) ? null : nextWeek, view: (next.view ?? view) === "carer" ? "carer" : null }), { replace: true });
  };
  const add = (over: Partial<ShiftDraft>) => setEditing({ original: null, draft: { groupId: "", caregiverUserId: "", day: today, note: "", ...DEFAULT_HOURS, ...over } });
  const open: Editing | null = editing ?? (newFor && data ? { original: null, draft: { groupId: data.openGroups.has(newFor) ? newFor : "", caregiverUserId: "", day: today, note: "", ...DEFAULT_HOURS } } : null);
  const close = () => {
    setEditing(null);
    if (newFor) show({});
  };
  const zone = t("schedule.zone", { place: timeZone === ISTANBUL ? t("schedule.istanbul") : (timeZone.split("/").pop() ?? timeZone).replace(/_/g, " "), offset: utcLabel(now, timeZone) });
  const suggest = useSuggest({
    weekStart: monday, facilityId: null, unitId: null, isPast: monday < mondayOf(today),
    planUrl: withQuery(PATHS.schedule, { week: monday === mondayOf(today) ? null : monday, view: view === "carer" ? "carer" : null }),
    draftUrl: withQuery(PATHS.schedule, { week: monday, view: "draft" }),
  });
  const rows = data ? planRows(view, data, move.shifts, search, text) : [];

  const body = () => {
    if (!data) return schedule.error ? <LoadError error={schedule.error} onRetry={schedule.refetch} /> : <LoadingState />;
    if (rows.length > 0) {
      return (
        <ScheduleGrid
          view={view}
          rows={rows.map((row) => ({ id: row.id, name: row.name, isClosed: row.isClosed, isGone: row.isGone, total: row.workMs > 0 ? format.duration(row.workMs) : null }))}
          days={weekDays(monday)}
          today={today}
          now={now}
          timeZone={timeZone}
          visits={data.visits}
          text={text}
          move={move}
          onAdd={(cell) => add({ day: cell.day, ...(view === "patient" ? { groupId: cell.row } : { caregiverUserId: cell.row }) })}
          onOpen={(shift) => (isLiveShift(shift) ? setEditing({ original: shift, draft: toDraft(shift, timeZone) }) : setRecord(shift))}
        />
      );
    }
    if (search.trim()) return <EmptyState icon={CalendarDays} title={t("schedule.noMatch", { query: search.trim() })} action={<button type="button" className="pc-link" onClick={() => setSearch("")}>{t("org.clearSearch")}</button>} />;
    return <EmptyState icon={CalendarDays} title={t(view === "patient" ? "schedule.emptyPatients" : "schedule.emptyCarers")} body={t(view === "patient" ? "schedule.emptyPatientsBody" : "schedule.emptyCarersBody")} />;
  };

  if (suggest.draft) return <DraftView {...suggest.draft} />;

  return (
    <div className="pc-stack">
      <div className="pc-pagebar">
        <p className="pc-caption pc-num">{zone}</p>
        <div className="pc-actions">
          <Button variant="outline" onClick={() => goTo(withQuery(PATHS.schedule, { view: "route" }))}>
            <Route size={16} aria-hidden="true" />
            {t("dayRoute.open")}
          </Button>
          <Button variant="outline" disabled={!data || data.shifts.length === 0} onClick={() => setIsCopying(true)}>
            <Copy size={16} aria-hidden="true" />
            {t("schedule.copy")}
          </Button>
          {suggest.button}
          <Button disabled={!data} onClick={() => add({ day: monday > today ? monday : today })}>
            <Plus size={16} aria-hidden="true" />
            {t("schedule.add")}
          </Button>
        </div>
      </div>
      {copy.outcome && data ? <CopyResult key={copy.outcome.targetMonday} outcome={copy.outcome} text={text} onDismiss={copy.dismiss} /> : null}
      <section className="pc-card pc-panel" aria-label={t("menu.items.schedule")}>
        <div className="pc-panel__bar">
          <WeekBar monday={monday} currentMonday={mondayOf(today)} labels={text.labels} onWeek={(next) => show({ week: next })} />
          <Segment label={t("schedule.view")} value={view} options={[{ value: "patient", label: t("schedule.byPatient") }, { value: "carer", label: t("schedule.byCarer") }]} onChange={(next) => show({ view: next })} />
          <SearchField id="schedule-search" label={t(view === "patient" ? "schedule.searchPatient" : "schedule.searchCarer")} value={search} onChange={setSearch} />
        </div>
        {body()}
        {data ? <Legend /> : null}
      </section>
      {open && data ? <ShiftDialog key={open.original?.id ?? "new"} data={data} text={text} today={today} initial={open.draft} original={open.original} onSaved={(day) => { setEditing(null); show({ week: mondayOf(day) }); }} onClose={close} /> : null}
      {suggest.dialog}
      {record ? <ShiftRecordDialog shift={record} text={text} onClose={() => setRecord(null)} /> : null}
      {isCopying && data ? (
        <CopyWeekDialog
          monday={monday}
          count={data.shifts.length}
          text={text}
          isPending={copy.isPending}
          error={copy.error}
          onClose={() => setIsCopying(false)}
          onConfirm={() => void copy.copy().then((isDone) => { if (isDone) { setIsCopying(false); show({ week: addDays(monday, WEEK_DAYS) }); } })}
        />
      ) : null}
    </div>
  );
}

const LEGEND = [["done", Check], ["running", CircleDot], ["missing", Clock]] as const;

function Legend() {
  const { t } = useTranslation("console");
  return (
    <div className="pc-panel__foot pc-week__legend">
      <ul className="pc-actions" aria-label={t("schedule.legend")}>
        {LEGEND.map(([state, Icon]) => <li key={state}><Icon size={14} aria-hidden="true" />{t(`schedule.state.${state}`)}</li>)}
        <li><Pencil size={14} aria-hidden="true" />{t("visit.corrected")}</li>
        <li><WifiOff size={14} aria-hidden="true" />{t("visit.offline")}</li>
      </ul>
      <p id="schedule-keys">{t("schedule.keys")}</p>
    </div>
  );
}
