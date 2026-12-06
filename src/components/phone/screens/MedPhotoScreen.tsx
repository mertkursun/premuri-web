import { Camera, Images } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader, type Space } from "../app/kit";
import "./screens.css";
import "./story.css";

/** "Add from a photo" entry screen; the interaction alert (shown by the app on the medication form) appears after a beat. */
export default function MedPhotoScreen({ live = true, space = "care" }: { live?: boolean; space?: Space }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space={space}>
      <StackHeader title={t("medPhoto.title")} />
      <div className="t-info"><Camera /><span>{t("medPhoto.intro")}</span></div>
      <span className="app__caption">{t("medPhoto.aiNote")}</span>
      <div className="a-btn a-btn--glow"><Camera />{t("medPhoto.take")}</div>
      <div className="a-btn a-btn--soft"><Images />{t("medPhoto.choose")}</div>
      <div className={live ? "t-alert is-live" : "t-alert"}>
        <div className="t-alert__card">
          <strong>{t("medPhoto.warnTitle")}</strong>
          <span>{t("medPhoto.warnBody")}</span>
          <span className="t-skel"><i /><i /></span>
          <span>{t("medPhoto.warnAsk")}</span>
          <div className="t-alert__actions"><span>{t("medPhoto.cancel")}</span><span>{t("medPhoto.addAnyway")}</span></div>
        </div>
      </div>
    </AppShell>
  );
}
