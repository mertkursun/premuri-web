import { Check, Mic, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import "./screens.css";
import "./story.css";

/** Voice entry: recording first; once `live`, the review step ("check what was read") with the heard sentence and one row to confirm. */
export default function BabyVoiceScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyVoice.title")} />
      {live ? (
        <>
          <p className="t-section">{t("babyVoice.review")}</p>
          <div className="a-card t-line t-voice__heard"><span className="app__caption">{t("babyVoice.heard")}</span><span>{t("babyVoice.sentence")}</span></div>
          <div className="a-card app__row">
            <span className="t-voice__check"><Check /></span>
            <span className="app__grow t-line"><span className="app__heading">{t("babyVoice.row")}</span><span className="app__caption">{t("babyVoice.rowWhen")}</span></span>
            <span className="t-linkrow">{t("babyVoice.edit")}</span>
          </div>
          <div className="a-btn a-btn--glow">{t("babyVoice.save")}</div>
          <div className="a-btn a-btn--soft">{t("babyVoice.cancel")}</div>
        </>
      ) : (
        <>
          <span className="app__caption" style={{ paddingInline: "calc(var(--u) * 6)" }}>{t("babyVoice.example")}</span>
          <div className="a-card t-voice__rec">
            <span className="t-voice__mic"><Mic /></span>
            <span className="app__heading">{t("babyVoice.recording")}</span>
            <span className="app__caption">{t("babyVoice.hint")}</span>
          </div>
          <div className="a-btn"><Square />{t("babyVoice.stop")}</div>
        </>
      )}
    </AppShell>
  );
}
