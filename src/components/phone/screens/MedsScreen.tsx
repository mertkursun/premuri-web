import { Lock, Package, Pill } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, TabHeader } from "../app/kit";
import { Bead, Chip, Segmented, SwipeRail } from "../app/widgets";
import "./screens.css";

/** Medications tab: a card per medicine with its state bead, stock chip and the swipe rail. */
export default function MedsScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell tab="meds">
      <TabHeader title={t("meds.title")} />
      <Segmented items={[t("meds.active"), t("meds.archived"), t("meds.deleted")]} active={0} />

      <div className="a-card s-medcard">
        <div className="app__row">
          <span className="a-bead a-bead--done s-locked"><Lock /></span>
          <div className="app__grow s-side">
            <span className="app__heading">{t("meds.m1")}</span>
            <span className="app__caption">{t("meds.m1when")}</span>
            <span className="app__caption">{t("meds.m1last")}</span>
          </div>
        </div>
        <div className="s-chips">
          <Chip tone="sunk" icon={Lock}>{t("meds.locked")}</Chip>
          <Chip tone="sunk">{t("meds.m1stock")}</Chip>
        </div>
      </div>

      <div className="a-card s-medcard">
        <div className="app__row">
          <Bead status="pending" icon={Pill} />
          <div className="app__grow s-side">
            <span className="app__heading">{t("meds.m2")}</span>
            <span className="app__caption">{t("meds.m2when")}</span>
          </div>
        </div>
        <div className="s-chips">
          <Chip tone="warn" icon={Package}>{t("meds.m2stock")}</Chip>
        </div>
        <SwipeRail label={t("meds.swipe")} />
      </div>
    </AppShell>
  );
}
