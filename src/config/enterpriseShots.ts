/** The real screens shown to organisations (public/enterprise). One list: every page takes the address and the size from here. */
interface Shot {
  src: string;
  /** The same screen with the English interface; a screen without one is shown as it is in both languages. */
  srcEn?: string;
  width: number;
  height: number;
}

const console16x10 = (name: string): Shot => ({ src: `/enterprise/console-${name}.webp`, srcEn: `/enterprise/en/console-${name}.webp`, width: 2880, height: 1800 });
const phone = (name: string): Shot => ({ src: `/enterprise/app-${name}.webp`, width: 780, height: 1696 });

export const SHOTS = {
  homecareShifts: console16x10("homecare-shifts"),
  homecareVisits: console16x10("homecare-visits"),
  homecareAlerts: console16x10("homecare-alerts"),
  careBoard: console16x10("care-board"),
  careBeds: console16x10("care-beds"),
  careMar: console16x10("care-mar"),
  careIncidents: console16x10("care-incidents"),
  careHandover: console16x10("care-handover"),
  nursingDaily: console16x10("nursing-daily"),
  nursingBeds: console16x10("nursing-beds"),
  nursingAssessments: console16x10("nursing-assessments"),
  nursingVisitors: console16x10("nursing-visitors"),
  nursingRoster: console16x10("nursing-roster"),
  staffUnit: phone("staff-unit"),
  staffRound: phone("staff-round"),
  staffHandover: phone("staff-handover"),
  staffIncident: phone("staff-incident"),
  homecareVisit: phone("homecare-visit"),
  familyHome: phone("family-home"),
  homecareFamily: phone("homecare-family"),
} as const satisfies Record<string, Shot>;

export type ShotId = keyof typeof SHOTS;

/** What the `<img>` takes for a screen in the visitor's language. */
export function shotImage(id: ShotId, lang: string): Pick<Shot, "src" | "width" | "height"> {
  const { src, srcEn, width, height }: Shot = SHOTS[id];
  return { src: lang === "en" && srcEn ? srcEn : src, width, height };
}
