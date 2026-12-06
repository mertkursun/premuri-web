import { Check, ChevronLeft, ChevronRight, FileText, Plus, ScanLine, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, RoundButton } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

const ACTIONS: readonly { key: string; sub?: string; icon: LucideIcon }[] = [
  { key: "scan", icon: ScanLine }, { key: "list", sub: "listSub", icon: FileText },
];
const GROUPS = [["atBirth", "d1"], ["month1", "d2"]] as const;

/** Baby vaccines: summary with the next dose, add-from-card and PDF list rows, then one card per dose by age group. */
export default function VaccinesScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <div className="a-head a-head--stack">
        <RoundButton icon={ChevronLeft} />
        <h1 className="a-head__title">{t("vaccines.title")}</h1>
        <RoundButton icon={Plus} />
      </div>
      <div className="a-card t-line">
        <span className="app__caption">{t("vaccines.who")}</span>
        <span className="app__heading">{t("vaccines.next")}</span>
        <span className="app__caption">{t("vaccines.age")}</span>
        <span className="app__caption">{t("vaccines.count")}</span>
      </div>
      <div className="a-card">
        {ACTIONS.map(({ key, sub, icon }) => (
          <div key={key} className="t-rowline">
            <IconBox icon={icon} />
            <span className="app__grow t-line"><span className="app__heading">{t(`vaccines.${key}`)}</span>{sub ? <span className="app__caption">{t(`vaccines.${sub}`)}</span> : null}</span>
            <ChevronRight className="a-row__chev" />
          </div>
        ))}
      </div>
      {GROUPS.map(([group, dose]) => (
        <div key={dose} className="t-group">
          <span className="app__caps">{t(`vaccines.${group}`)}</span>
          <div className="a-card app__row t-new">
            <span className="app__grow t-line">
              <span className="app__heading">{t(`vaccines.${dose}`)}</span>
              <span className="app__caption">{t(`vaccines.${dose}sub`)}</span>
              <Chip tone="ok" icon={Check}>{t("vaccines.done")}</Chip>
            </span>
            <ChevronRight className="a-row__chev" />
          </div>
        </div>
      ))}
    </AppShell>
  );
}
