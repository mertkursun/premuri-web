import { Search, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const LEVELS = [["avoid", "danger"], ["limit", "warn"], ["prepare", "soft"], ["ask", "sunk"]] as const;

/** "Can I eat this?": the list's four marks (none of them says a food is fine); for a food that is not listed, the AI note once `live`. */
export default function FoodScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.food.title")} />
      <div className="a-card app__row c-search"><Search /><span className="app__grow">{t("screen.food.query")}</span></div>
      <div className="a-card t-line c-gap">
        <span className="app__heading">{t("screen.food.legend")}</span>
        <span className="c-chips">{LEVELS.map(([key, tone]) => <Chip key={key} tone={tone}>{t(`screen.food.level.${key}`)}</Chip>)}</span>
        <span className="app__caption">{t("screen.food.legendNote")}</span>
      </div>
      {live ? (
        <div className="a-card t-line c-gap">
          <span className="app__row c-between"><span className="app__heading">{t("screen.food.aiLabel")}</span><Chip tone="sunk">{t("screen.food.level.ask")}</Chip></span>
          <span className="t-skel c-skel"><i /><i /></span>
          <span className="app__caption">{t("screen.food.aiDisclaimer")}</span>
          <span className="app__caption">{t("screen.food.notStored")}</span>
        </div>
      ) : (
        <>
          <span className="app__strong c-pad">{t("screen.food.notListed")}</span>
          <div className="a-btn a-btn--soft"><Sparkles />{t("screen.food.ask")}</div>
          <span className="app__caption c-pad">{t("screen.food.askSub")}</span>
        </>
      )}
    </AppShell>
  );
}
