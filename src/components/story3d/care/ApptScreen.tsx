import { CalendarDays, Clock, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../phone/app/kit";
import "../../phone/screens/story.css";
import "./careScreens.css";

const CATEGORIES = ["general", "checkup", "lab"] as const;
const SELECTED = "checkup";

/**
 * New appointment form (app/appointments/create.tsx): title, category chips, location from search, date and time, notes and
 * "Questions for Doctor", then the save button. Filled in with the visit of the story; `live` presses the save button.
 */
export default function ApptScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("apptNew.title")} />
      <div className="c-field">
        <span className="c-field__label">{t("apptNew.name")}</span>
        <span className="c-field__box">{t("visit.name")}</span>
      </div>
      <div className="c-field">
        <span className="c-field__label">{t("apptNew.category")}</span>
        <span className="t-filters">
          {CATEGORIES.map((key) => <span key={key} className={key === SELECTED ? "t-filter t-filter--on" : "t-filter"}>{t(`apptNew.${key}`)}</span>)}
        </span>
      </div>
      <div className="c-field">
        <span className="c-field__label">{t("apptNew.location")}</span>
        <span className="c-field__box"><MapPin />{t("visit.where")}</span>
      </div>
      <div className="c-pair">
        <div className="c-field">
          <span className="c-field__label">{t("apptNew.date")}</span>
          <span className="c-field__box"><CalendarDays />{t("apptNew.dateValue")}</span>
        </div>
        <div className="c-field">
          <span className="c-field__label">{t("apptNew.time")}</span>
          <span className="c-field__box"><Clock />14:00</span>
        </div>
      </div>
      <div className="c-field">
        <span className="c-field__label">{t("apptNew.questions")}</span>
        <span className="c-field__box c-field__box--tall">{t("apptNew.questionsValue")}</span>
      </div>
      <span className={live ? "c-save is-live" : "c-save"}>{t("apptNew.save")}</span>
    </AppShell>
  );
}
