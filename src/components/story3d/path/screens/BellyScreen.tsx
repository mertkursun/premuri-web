import { BellRing, Camera, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Segmented } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** Weeks 4 to 18 of the photo wall: which have a photo (drawn as a soft silhouette, no real image), this week last. */
const FIRST_WEEK = 4;
const THIS_WEEK = 18;
const WITH_PHOTO: ReadonlySet<number> = new Set([5, 6, 8, 9, 11, 12, 14, 15, 17]);
const WEEKS = Array.from({ length: THIS_WEEK - FIRST_WEEK + 1 }, (_, index) => FIRST_WEEK + index);

/** Belly photos: the weekly wall, this week's empty cell, the weekly reminder row and the privacy line. */
export default function BellyScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.belly.title")} />
      <Segmented items={[t("screen.belly.tabs.weeks"), t("screen.belly.tabs.compare")]} active={0} />
      <span className="app__caption c-pad">{t("screen.belly.summary")}</span>
      <div className="p-wall">
        {WEEKS.map((week) => {
          const state = week === THIS_WEEK ? "now" : WITH_PHOTO.has(week) ? "photo" : "empty";
          return <span key={week} className={`p-cell p-cell--${state}`}>{state === "now" ? <Camera /> : null}<span className="p-cell__week">{week}</span></span>;
        })}
      </div>
      <div className="a-card t-rowline p-remind">
        <BellRing />
        <span className="app__grow t-line"><span className="app__strong">{t("screen.belly.reminder")}</span><span className="app__caption">{t("screen.belly.reminderValue")}</span></span>
        <ChevronRight className="p-chev" />
      </div>
      <div className="a-btn">{t("screen.belly.add")}</div>
      <span className="app__caption c-pad">{t("screen.belly.privacy")}</span>
    </AppShell>
  );
}
