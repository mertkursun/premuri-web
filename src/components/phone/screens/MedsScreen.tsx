import { Lock, Pill, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, Chip } from "../app/kit";
import "./screens.css";

const MEDS = [
  { key: "metformin", tone: "ok" },
  { key: "amlodipine", tone: "warn" },
  { key: "vitamind", tone: "ok" },
  { key: "aspirin", tone: "danger" },
] as const;

/** Medication list with stock chips and the 30-minute dose lock. */
export default function MedsScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell tab="meds">
      <div className="app__title">{t("meds.title")}</div>
      <div className="a-card s-lock">
        <div className="app__row">
          <Avatar name="Ayşe" slot={0} />
          <div className="app__grow">
            <div className="app__strong">{t("meds.lockTitle")}</div>
            <div className="app__sub">{t("meds.lockBody")}</div>
          </div>
          <Chip tone="soft"><Lock size={11} strokeWidth={2.6} /> 28:00</Chip>
        </div>
        <div className="s-track"><span className={live ? "s-track__fill is-live" : "s-track__fill"} /></div>
      </div>
      {MEDS.map((med, i) => (
        <div key={med.key} className="a-card s-medrow" style={{ ["--i" as string]: i }}>
          <span className="a-iconbox"><Pill /></span>
          <div className="app__grow">
            <div className="app__strong">{t(`meds.items.${med.key}.name`)}</div>
            <div className="app__sub">{t(`meds.items.${med.key}.when`)}</div>
          </div>
          <Chip tone={med.tone}>{t(`meds.items.${med.key}.stock`)}</Chip>
        </div>
      ))}
      <span className="s-fab"><Plus size={18} strokeWidth={2.6} /> {t("meds.add")}</span>
    </AppShell>
  );
}
