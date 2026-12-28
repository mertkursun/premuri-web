/** Server answers of wave 3 (CONSOLE-AI-CONTRACT §12, §13), for tests. */
export const WEEK = "2030-03-11";
const at = (day: string, time: string) => `${day}T${time}:00+03:00`;
const settings = { min_rest_hours: 11, weekly_hours_high: 45, weekly_hours_over: 60, night_ratio_high: 0.4 };
const staff = (id: string, name: string, over: Record<string, unknown> = {}) => ({ member_id: id, user_id: `u-${id}`, name, team_ids: [], unit_ids: [], patient_ids: ["p-a", "p-b"], absences: [], ...over });
const patient = (id: string, name: string, area: string) => ({ org_patient_id: id, group_id: `g-${id}`, name, area_label: area, team_ids: [] });
const visit = (id: string, member: string, target: string, day: string, from: string, to: string) =>
  ({ source: "home", id, member_id: member, org_patient_id: target, unit_id: null, starts_at: at(day, from), ends_at: at(day, to) });

export const homeInputs = () => ({
  mode: "home", week_start: WEEK, timezone: "Europe/Istanbul", settings,
  staff: [staff("m1", "Elif Kaya"), staff("m2", "Mert Aydın", { absences: [{ from: "2030-03-12", to: "2030-03-12" }] })],
  patients: [patient("p-a", "Ayşe Demir", "Kadıköy"), patient("p-b", "Hasan Şahin", "Moda")],
  units: [], templates: [],
  shifts: [
    visit("s1", "m1", "p-a", "2030-03-04", "09:00", "13:00"),
    visit("s2", "m1", "p-a", "2030-03-05", "09:00", "13:00"),
    visit("s3", "m2", "p-b", "2030-03-06", "14:00", "18:00"),
    visit("s4", "m2", "p-b", "2030-03-14", "14:00", "18:00"),
    visit("s5", "m2", "p-b", "2030-03-07", "14:00", "18:00"),
  ],
});

export const facilityInputs = (unitId = "un-1") => ({
  mode: "facility", week_start: WEEK, timezone: "Europe/Istanbul", settings,
  staff: ["Selin Ak", "Derya Er", "Can Us", "Ece Ay"].map((name, index) => staff(`m${index + 1}`, name, { unit_ids: [unitId], patient_ids: [] })),
  patients: [],
  units: [{ unit_id: unitId, name: "Kat 1", service_type: "care_center", ratio_limit: 10, residents: 18 }],
  templates: [{ template_id: "t-day", name: "Gündüz", preset_code: "day_8", start_time: "08:00", duration_min: 480 }],
  shifts: [],
});

const busyGrid = () => [[0, 3, 1, 1, 0, 1], [1, 4, 2, 0, 0, 0], [0, 2, 2, 1, 1, 0], [1, 3, 1, 2, 0, 1], [0, 2, 1, 1, 0, 1], [1, 2, 1, 1, 1, 1], [1, 1, 1, 0, 0, 1]];
const section = (over: Record<string, unknown>) => ({
  facility_id: null, name: null, units: [], areas: [], total: 0, enough: false, filtered_total: 0, filtered_enough: false,
  grid: [], by_kind: [], by_unit: [], by_place: [], by_area: [], ...over,
});

/** Answers as the server does: the filters are applied there. */
export const patternsAnswer = (args: Record<string, unknown> = {}) => {
  const isRare = args.p_kind === "injury";
  const care = section({
    type: "care_center", facility_id: "f1", name: "Çınar", units: [{ id: "un-1", name: "A Blok" }, { id: "un-2", name: "B Blok" }],
    total: 43, enough: true, filtered_total: isRare ? 3 : 43, filtered_enough: !isRare,
    grid: isRare ? [] : busyGrid(), by_unit: [{ id: "un-1", name: "A Blok", count: 26 }, { id: null, name: null, count: 17 }],
    by_kind: [{ code: "fall", count: 40 }, { code: "injury", count: 3 }], by_place: isRare ? [] : [{ code: "room", count: 30 }, { code: "corridor", count: 13 }],
  });
  const home = section({ type: "home", areas: ["Kadıköy", "Moda"], total: 3, filtered_total: 3, grid: [] as number[][] });
  const sections = args.p_unit_id ? [care] : args.p_area ? [home] : [care, home];
  return { from: "2030-01-01", to: "2030-03-31", generated_at: "2030-03-31T08:00:00Z", min_records: 5, sections };
};
