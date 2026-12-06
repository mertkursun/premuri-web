import { Baby, Droplet, Milk, Mic, Moon, Utensils, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

const QUICK: readonly { key: string; icon: LucideIcon }[] = [
  { key: "breast", icon: Baby }, { key: "bottle", icon: Milk }, { key: "solid", icon: Utensils },
  { key: "diaper", icon: Droplet }, { key: "sleep", icon: Moon }, { key: "voice", icon: Mic },
];
const TOTAL_KEYS = ["bottle", "breast", "diaper", "sleep"] as const;
type TotalKey = (typeof TOTAL_KEYS)[number];

/** The same screen at different hours of the baby story; `day` is the default sample. */
export type LogMoment = "day" | "night" | "morning" | "noon";

interface MomentData {
  /** Today's totals that have a value (the rest show a dash). */
  totals: readonly TotalKey[];
  /** Entries, newest first: icon and the key of its title (`<key>sub` is the second line). */
  rows: readonly { icon: LucideIcon; key: string }[];
}

const NIGHT_ROWS = [{ icon: Droplet, key: "diaper1" }, { icon: Baby, key: "breast1" }] as const;
const MOMENTS: Record<LogMoment, MomentData> = {
  day: { totals: ["bottle", "sleep"], rows: [{ icon: Milk, key: "r1" }, { icon: Moon, key: "r2" }] },
  night: { totals: ["breast", "diaper", "sleep"], rows: [{ icon: Moon, key: "sleepOpen" }, ...NIGHT_ROWS] },
  morning: { totals: ["breast", "diaper", "sleep"], rows: [{ icon: Moon, key: "sleepDone" }, ...NIGHT_ROWS] },
  noon: { totals: ["bottle", "breast", "diaper", "sleep"], rows: [{ icon: Milk, key: "bottle1" }, { icon: Moon, key: "sleepDone" }, { icon: Droplet, key: "diaper1" }] },
};

/** Baby daily care: six quick tiles (the last one is voice entry), today's totals, then the entries. */
export default function BabyLogScreen({ moment = "day" }: { live?: boolean; moment?: LogMoment }) {
  const { t } = useTranslation("screens");
  const { totals, rows } = MOMENTS[moment];
  const base = moment === "day" ? "babyLog" : `babyLog.${moment}`;
  return (
    <AppShell space="care">
      <StackHeader title={t("babyLog.title")} />
      <div className="t-quick">
        {QUICK.map(({ key, icon }) => <span key={key} className="t-quick__tile"><IconBox icon={icon} />{t(`babyLog.${key}`)}</span>)}
      </div>
      <p className="t-section">{t("babyLog.today")}</p>
      <div className="t-totals">
        {TOTAL_KEYS.map((key) => (
          <span key={key} className="t-total"><span className="app__caption">{t(`babyLog.${key}`)}</span><strong>{totals.includes(key) ? t(`${base}.${key}Value`) : "—"}</strong></span>
        ))}
      </div>
      {rows.map(({ icon, key }) => (
        <div key={key} className="a-card app__row t-new">
          <IconBox icon={icon} />
          <span className="t-line"><span className="app__heading">{t(`${base}.${key}`)}</span><span className="app__caption">{t(`${base}.${key}sub`)}</span></span>
        </div>
      ))}
      <span className="t-linkrow">{t("babyLog.older")}</span>
    </AppShell>
  );
}
