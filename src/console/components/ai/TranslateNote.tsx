import { Languages } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAiRequest } from "../../hooks/useAiRequest";
import { useAiState } from "../../hooks/useConsoleAi";
import { useHealthGate } from "../../hooks/useHealthGate";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { healthAccess } from "../../lib/healthAi/access";
import type { AiState } from "../../services/consoleAi";
import { requestTranslation, TRANSLATE_LIMIT, type TranslateSource, type Translation } from "../../services/healthAi";
import { useAiMessage } from "../briefing/useAiMessage";

interface Props { source: TranslateSource; id: string; text: string | null | undefined }

/** [Translate] under a note; the original is never hidden. Nothing at all while the feature is closed. */
export function TranslateNote({ source, id, text }: Props) {
  const state = useAiState().data;
  const { i18n } = useTranslation(AI_NS);
  const access = healthAccess(state, "translate");
  if (!state || access === "hidden" || !text?.trim()) return null;
  const target = i18n.language.startsWith("en") ? "en" : "tr";
  /* Keyed: another panel language or an edited note drops the old translation. */
  return <Translator key={`${target}|${id}|${text}`} state={state} isBlocked={access === "blocked"} source={source} id={id} text={text} target={target} />;
}

function Translator({ state, isBlocked, source, id, text, target }: { state: AiState; isBlocked: boolean; source: TranslateSource; id: string; text: string; target: "tr" | "en" }) {
  const { t } = useTranslation(AI_NS);
  const { orgId } = useOrgScope();
  const message = useAiMessage(state);
  const gate = useHealthGate("translate");
  const { data, error, isWorking, run } = useAiRequest<Translation>(gate.askConsent);
  const [isHidden, setIsHidden] = useState(false);
  const [notice, setNotice] = useState<"tooLong" | "blocked" | null>(null);
  const panelId = useId();
  const translation = data?.status === "translated" ? data.translation : null;
  const isShown = translation !== null && !isHidden;
  const ask = () => run(() => requestTranslation(orgId, source, id, target));
  const press = () => {
    if (isWorking) return;
    if (isBlocked) setNotice("blocked");
    else if (text.length > TRANSLATE_LIMIT) setNotice("tooLong");
    else if (data) setIsHidden(!isHidden);
    else gate.guard(ask);
  };
  const problem = error === "CONSOLE_AI_MISMATCH" ? t("translate.mismatch")
    : error === "CONSOLE_AI_TOO_LONG" ? t("translate.tooLong")
    : error === "CONSOLE_AI_FAILED" ? t("translate.failed")
    : error ? message(error) : null;

  return (
    <div className="pc-translate">
      {data?.status === "same_language" ? null : (
        <button type="button" className="pc-link pc-translate__btn" aria-expanded={translation ? isShown : undefined} aria-controls={isShown ? panelId : undefined} aria-disabled={isBlocked || isWorking || undefined} onClick={press}>
          <Languages size={14} aria-hidden="true" />
          {t(isShown ? "translate.hide" : translation ? "translate.show" : "translate.action")}
        </button>
      )}
      <div role="status" className="pc-translate__status">
        {isWorking ? <p className="pc-caption">{t("translate.working")}</p> : null}
        {data?.status === "same_language" ? <p className="pc-caption">{t("translate.same")}</p> : null}
        {notice === "tooLong" ? <p className="pc-caption">{t("translate.tooLong")}</p> : null}
        {notice === "blocked" && state.ai !== "ok" ? <p className="pc-caption">{message(state.ai)}</p> : null}
        {problem ? <p className="pc-caption">{problem}</p> : null}
        {isShown ? (
          <div id={panelId} className="pc-translate__box">
            <p className="pc-caption">{t("translate.label")}</p>
            <p className="pc-caption">{t("translate.check")}</p>
            <p lang={target}>{translation}</p>
          </div>
        ) : null}
      </div>
      {error === "CONSOLE_AI_FAILED" || error === "CONSOLE_AI_MISMATCH" ? <button type="button" className="pc-link pc-translate__btn" onClick={ask}>{t("translate.retry")}</button> : null}
      {gate.dialog}
    </div>
  );
}
