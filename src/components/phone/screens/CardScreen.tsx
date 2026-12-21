import { Cross, Phone, QrCode } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

const SECTIONS = [
  { id: "person", rows: ["bloodType"] },
  { id: "health", rows: ["allergies"] },
] as const;

/**
 * Emergency medical card (personal account), trimmed so the lock-screen entry fits the frame (no subtitle, name, birth year or conditions):
 * titled sections of label and value, medications, contacts with a call button, "share with QR code", the lock-screen entry.
 */
export default function CardScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell>
      <StackHeader title={t("card.title")} />
      {SECTIONS.map(({ id, rows }) => (
        <div key={id} className="a-card t-card">
          <span className="app__heading">{t(`card.${id}`)}</span>
          {rows.map((row) => (
            <span key={row} className="t-line"><span className="app__caption">{t(`card.${row}`)}</span><span className="app__strong">{t(`card.${row}Value`)}</span></span>
          ))}
        </div>
      ))}
      <div className="a-card t-card">
        <span className="app__heading">{t("card.meds")}</span>
        <span className="app__strong">{t("card.med1")}</span>
        <span className="app__strong">{t("card.med2")}</span>
      </div>
      <div className="a-card t-card">
        <span className="app__heading">{t("card.contacts")}</span>
        <div className="app__row">
          <span className="app__grow t-line"><span className="app__strong">{t("card.contactName")}</span><span className="app__caption">{t("card.contactSub")}</span></span>
          <span className="t-card__call"><Phone /></span>
        </div>
      </div>
      <div className="a-btn"><QrCode />{t("card.share")}</div>
      {/* The app's LockCardEntry under the share button (iOS wording, switched off). */}
      <div className="a-card">
        <div className="app__row">
          <IconBox icon={Cross} />
          <span className="app__grow t-line"><span className="app__heading">{t("card.lock")}</span><span className="app__caption">{t("card.lockSub")}</span></span>
          <Chip tone="sunk">{t("card.lockOff")}</Chip>
        </div>
      </div>
    </AppShell>
  );
}
