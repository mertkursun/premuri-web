import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { healthAccess } from "../lib/healthAi/access";
import { buildTemplate, greeting } from "../lib/healthAi/template";
import { TEMPLATE_WORDS, type MessageLanguage } from "../lib/healthAi/templateWords";
import { useOrg } from "../auth/orgContext";
import type { AiErrorCode, AiState } from "../services/consoleAi";
import { requestFamilyDraft, type FamilyAsk, type FamilyDraftAnswer, type FamilyFacts } from "../services/healthAi";
import { aiStateKey } from "./useConsoleAi";
import type { FamilyContact } from "./useFamilyFacts";
import { useHealthGate } from "./useHealthGate";
import { useOrgScope } from "./useOrgScope";

interface Written { answer: FamilyDraftAnswer; language: MessageLanguage; includeDescription: boolean }

interface Input {
  state: AiState;
  ask: FamilyAsk;
  facts: FamilyFacts | null;
  contact: FamilyContact | null;
  day: string;
  /** The facts on screen still belong to the previous choice. */
  isOutdated: boolean;
}

/**
 * The text of the window: the ready-made template until a model draft is written, then that draft, then whatever the
 * person changed. Confirming is bound to the exact text, so any change unticks it. Nothing is kept outside this hook.
 */
export function useFamilyDraft({ state, ask, facts, contact, day, isOutdated }: Input) {
  const { i18n } = useTranslation();
  const { orgId } = useOrgScope();
  const signature = useOrg().selected?.orgName ?? "";
  const client = useQueryClient();
  const locale = i18n.language.startsWith("en") ? "en" : "tr";
  const access = healthAccess(state, "family");
  const gate = useHealthGate("family");
  const [language, setLanguage] = useState<MessageLanguage>(locale);
  const [written, setWritten] = useState<Written | null>(null);
  const [edit, setEdit] = useState<{ text: string; basis: string; contactId: string | null } | null>(null);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const isBusy = useRef(false);
  const isMounted = useRef(true);

  const basis = `${contact?.id ?? ""}|${language}|${ask.includeDescription}`;
  /* The model writes neither greeting nor signature; the template and its draft are signed the same way. */
  const unsigned = !facts || !contact ? ""
    : written ? `${greeting(contact.fullName, written.language)}\n\n${written.answer.draft}\n\n${TEMPLATE_WORDS[written.language].closing}`
    : buildTemplate({ facts: facts.facts, kind: ask.kind, language, contact: contact.fullName, patient: facts.patientName.split(/\s+/)[0] ?? "", day });
  const generated = unsigned && signature ? `${unsigned}\n${signature}` : unsigned;
  const contactId = contact?.id ?? null;
  /* A changed text was written to one person: it never follows to another. */
  if (edit && edit.contactId !== contactId) setEdit(null);
  const own = edit?.contactId === contactId ? edit : null;
  const text = own?.text ?? generated;
  const isEdited = own !== null && own.text !== generated;
  /* What was read and ticked: this person, these choices, exactly this text. Any change unticks for good. */
  const read = `${basis}|${text}`;
  /* A description that was unticked may still be in the text: until the facts and the text have dropped it, no approval. */
  const isDescriptionLeft = !ask.includeDescription && (written?.includeDescription === true || own?.basis.endsWith("|true") === true);
  const isLocked = isOutdated || isDescriptionLeft;
  if (confirmed !== null && (confirmed !== read || isLocked)) setConfirmed(null);
  const isStale = (written !== null && (written.language !== language || written.includeDescription !== ask.includeDescription)) || (isEdited && own.basis !== basis);

  const write = async () => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsWorking(true);
    setError(null);
    const result = await requestFamilyDraft(orgId, ask, language, locale);
    isBusy.current = false;
    void client.invalidateQueries({ queryKey: aiStateKey(orgId) });
    if (!isMounted.current) return;
    setIsWorking(false);
    if (result.ok) {
      setWritten({ answer: result.data, language, includeDescription: ask.includeDescription });
      setEdit(null);
    } else if (result.code === "AI_CONSENT_REQUIRED" || result.code === "HEALTH_TEXT_CONSENT_REQUIRED") gate.askConsent(() => void write(), result.code);
    else setError(result.code);
  };

  /* Written as the window opens only when nothing has to be asked first; otherwise the template waits with its button. */
  const isReady = access === "ready" && contact !== null && (facts?.facts.length ?? 0) > 0;
  const hasStarted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => void (isMounted.current = false);
  }, []);
  useEffect(() => {
    if (!isReady || hasStarted.current) return;
    const timer = window.setTimeout(() => {
      hasStarted.current = true;
      void gate.isClear().then((isClear) => {
        if (isClear && isMounted.current) void write();
      });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the window has what it needs
  }, [isReady]);

  const rewrite = () => {
    if (access === "ready") return gate.guard(() => void write());
    setWritten(null);
    setEdit(null);
    setError(null);
  };

  return {
    access,
    text,
    written,
    language,
    setLanguage,
    isEdited,
    isStale,
    isWorking,
    error,
    isLocked,
    isConfirmed: !isLocked && text !== "" && confirmed === read,
    confirm: (isOn: boolean) => setConfirmed(isOn && !isLocked ? read : null),
    change: (value: string) => setEdit({ text: value, basis, contactId }),
    restore: () => setEdit(null),
    rewrite,
    dialog: gate.dialog,
  };
}

export type FamilyDraft = ReturnType<typeof useFamilyDraft>;
