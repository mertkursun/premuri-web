import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFamilyDraft } from "../../../hooks/useFamilyDraft";
import type { FamilyContact } from "../../../hooks/useFamilyFacts";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import { factLines, MESSAGE_LIMIT } from "../../../lib/healthAi/template";
import { MESSAGE_LANGUAGES, TEMPLATE_WORDS } from "../../../lib/healthAi/templateWords";
import type { AiState } from "../../../services/consoleAi";
import type { FamilyAsk, FamilyFacts } from "../../../services/healthAi";
import { useAiMessage } from "../../briefing/useAiMessage";
import { Button } from "../../ui/Button";
import { SelectField } from "../../ui/SelectField";
import { AiDraft } from "../AiDraft";
import { FamilyDraftActions } from "./FamilyDraftActions";

interface Props {
  state: AiState;
  ask: FamilyAsk;
  facts: FamilyFacts;
  contacts: readonly FamilyContact[];
  day: string;
  isOutdated: boolean;
  onIncludeDescription: (isOn: boolean) => void;
  onDirty: (isDirty: boolean) => void;
}

export function FamilyDraftBody({ state, ask, facts, contacts, day, isOutdated, onIncludeDescription, onDirty }: Props) {
  const { t, i18n } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const message = useAiMessage(state);
  const id = useId();
  const [contactId, setContactId] = useState(contacts[0]?.id ?? "");
  const contact = contacts.find((row) => row.id === contactId) ?? contacts[0] ?? null;
  const draft = useFamilyDraft({ state, ask, facts, contact, day, isOutdated });
  useEffect(() => onDirty(draft.isEdited), [draft.isEdited, onDirty]);
  const locale = i18n.language.startsWith("en") ? "en" : "tr";
  const names = new Intl.DisplayNames([locale], { type: "language" });
  const used = draft.written ? facts.facts.filter((fact) => draft.written?.answer.factIds.includes(fact.id)) : facts.facts;
  const blocked = state.ai !== "ok" && draft.access === "blocked" ? message(state.ai) : null;
  const problem = draft.error === null ? null : draft.error === "CONSOLE_AI_FAILED" || draft.error === "CONSOLE_AI_MISMATCH" ? t("family.aiFailed") : message(draft.error);

  return (
    <div className="pc-family__cols">
      <div className="pc-family__side">
        <SelectField id={`${id}-contact`} label={t("family.contact")} value={contact?.id ?? ""} options={contacts.map((row) => ({ value: row.id, label: row.fullName }))} onChange={setContactId} />
        <SelectField id={`${id}-language`} label={t("family.language")} value={draft.language} options={MESSAGE_LANGUAGES.map((code) => ({ value: code, label: names.of(code) ?? code }))} onChange={draft.setLanguage} />
        {ask.kind === "incident" ? (
          <div>
            <label className="pc-option">
              <input type="checkbox" checked={ask.includeDescription} aria-describedby={`${id}-description`} onChange={(event) => onIncludeDescription(event.target.checked)} />
              <span>{t("family.includeDescription")}</span>
            </label>
            <p id={`${id}-description`} className="pc-caption">{t("family.descriptionWarning")}</p>
          </div>
        ) : null}
        <section aria-labelledby={`${id}-facts`}>
          <h3 id={`${id}-facts`} className="pc-caption">{t("family.facts")}</h3>
          <ul className="pc-family__facts">
            {used.flatMap((fact) => factLines(fact, TEMPLATE_WORDS[locale], locale).map((line, index) => <li key={`${fact.id}-${index}`}>{line}</li>))}
          </ul>
        </section>
      </div>
      <div className="pc-family__main">
        <AiDraft label={draft.written ? undefined : t("family.template")} time={draft.written ? format.time(draft.written.answer.generatedAt) : ""}>
          {draft.written ? <p className="pc-caption">{t("family.check")}</p> : null}
          <textarea className="pc-textarea pc-family__text" rows={11} aria-label={t("family.message")} lang={draft.written?.language ?? draft.language} value={draft.text} readOnly={draft.isWorking} onChange={(event) => draft.change(event.target.value)} />
          <div className="pc-family__meta">
            <span className="pc-caption pc-num" data-over={draft.text.length > MESSAGE_LIMIT || undefined}>{draft.text.length} / {MESSAGE_LIMIT}</span>
            {draft.isEdited ? <button type="button" className="pc-link" onClick={draft.restore}>{t("family.restore")}</button> : null}
          </div>
        </AiDraft>
        <div role="status">
          {draft.isWorking ? <p className="pc-caption">{t("family.writing")}</p> : null}
          {draft.isStale && !draft.isWorking ? <p className="pc-caption">{t("family.stale")}</p> : null}
          {problem ? <p className="pc-caption">{problem}</p> : null}
          {blocked ? <p className="pc-caption">{blocked}</p> : null}
        </div>
        {draft.access === "ready" || draft.isStale || draft.isEdited ? (
          <div className="pc-actions">
            <Button variant={draft.written ? "ghost" : "soft"} isLoading={draft.isWorking} onClick={draft.rewrite}>{t(draft.written || draft.access !== "ready" ? "family.rewrite" : "family.write")}</Button>
          </div>
        ) : null}
        <FamilyDraftActions text={draft.text} phone={contact?.phone ?? null} isConfirmed={draft.isConfirmed} isLocked={draft.isLocked} onConfirm={draft.confirm} />
      </div>
      {draft.dialog}
    </div>
  );
}
