import { Check, PackagePlus, Pencil, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip } from "../app/widgets";
import "./screens.css";
import "./story.css";
import "./stock.css";

/** Share of the pack still left (4 of 30 tablets: two days at two doses a day), drawn as the stock bar. */
const LEFT_SHARE = "13%";

/**
 * Medication detail in the personal space, scrolled to its stock: name and strength, today's dose chips, then the stock card
 * (the app's MedDetailHeaderCard, DetailTimeBadges and StockStatusCard): critical chip, bar, "4 of 30 left", order link, refill;
 * then the last dose (RecentDosesSection). The week rings and side effects between them are left out.
 */
export default function StockScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="personal">
      <StackHeader title={t("stock.title")} trailing={Pencil} />
      <div className="t-stockhead">
        <span className="t-stockhead__name">{t("stock.name")}</span>
        <span className="app__caption">{t("stock.dose")}</span>
        <span className="t-stockhead__chips">
          <Chip tone="ok" icon={Check}>{t("stock.morning")}</Chip>
          <Chip tone="sunk">{t("stock.evening")}</Chip>
        </span>
      </div>
      <div className="a-card t-stock">
        <div className="app__row">
          <span className="app__grow app__heading">{t("stock.section")}</span>
          <Chip tone="danger" icon={TriangleAlert}>{t("stock.chip")}</Chip>
        </div>
        <span className="t-stock__track"><span className="t-stock__fill" style={{ width: LEFT_SHARE }} /></span>
        <div className="app__row">
          <span className="app__grow app__strong">{t("stock.left")}</span>
          <span className="t-stock__link">{t("stock.order")}</span>
        </div>
        <span className="a-btn a-btn--soft t-stock__refill"><PackagePlus />{t("stock.refill")}</span>
      </div>
      <div className="a-card t-stock">
        <div className="app__row">
          <span className="app__grow app__heading">{t("stock.recent")}</span>
          <span className="t-stock__link">{t("stock.viewAll")}</span>
        </div>
        <div className="app__row">
          <span className="app__grow t-line"><span className="app__strong">{t("stock.lastDose")}</span><span className="app__caption">{t("stock.lastBy")}</span></span>
          <Chip tone="ok" icon={Check}>{t("stock.taken")}</Chip>
        </div>
      </div>
    </AppShell>
  );
}
