import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { INVITE_MAX, parseEmailList, type ParsedEmails } from "../../lib/staffModel";
import { inviteStaff } from "../../services/invites";
import { INVITE_ROLES, type InviteRole, type InviteSummary } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";

type Step = "write" | "review" | "result";

interface BulkInviteDialogProps {
  orgId: string;
  /** Addresses with an open invite: the preview says they will be skipped. */
  pending: readonly string[];
  isFull: boolean;
  onClose: () => void;
}

/** Paste → check → send (DESIGN-CONSOLE §8.9). Nothing leaves the browser before the third step. */
export function BulkInviteDialog({ orgId, pending, isFull, onClose }: BulkInviteDialogProps) {
  const { t } = useTranslation("console");
  const [step, setStep] = useState<Step>("write");
  const [role, setRole] = useState<InviteRole>("caregiver");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<"empty" | "tooMany" | null>(null);
  const [summary, setSummary] = useState<InviteSummary | null>(null);
  const { run, isPending, error } = useOrgAction();
  const parsed = useMemo(() => parseEmailList(text), [text]);
  const area = useRef<HTMLTextAreaElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step !== "write") body.current?.focus();
  }, [step]);

  const review = () => {
    const next = parsed.valid.length > INVITE_MAX ? "tooMany" : parsed.valid.length + parsed.invalid.length === 0 ? "empty" : null;
    setProblem(next);
    if (next) area.current?.focus();
    else setStep("review");
  };
  const send = async () => {
    const result = await run(() => inviteStaff(orgId, role, parsed.valid), [keys.invites(orgId)]);
    if (!result.ok) return;
    setSummary(result.data);
    setStep("result");
  };

  return (
    <Dialog title={t("invite.title")} onClose={onClose} isLocked={isPending} isWide>
      <div className="pc-form" ref={body} tabIndex={-1}>
        <p className="pc-caption">{t(`invite.step.${step}`)}</p>
        {step === "write" ? (
          <>
            <SelectField id="invite-role" label={t("invite.role")} value={role} options={INVITE_ROLES.map((value) => ({ value, label: t(`roles.${value}`) }))} onChange={setRole} />
            {role === "caregiver" && isFull ? <Notice tone="lock">{t("errors.org.ORG_SEAT_LIMIT")}</Notice> : null}
            <EmailArea areaRef={area} value={text} count={parsed.valid.length + parsed.invalid.length} problem={problem} onChange={(value) => { setText(value); setProblem(null); }} />
          </>
        ) : null}
        {step === "review" ? <Review parsed={parsed} known={parsed.valid.filter((email) => pending.includes(email)).length} role={role} /> : null}
        {step === "result" && summary ? <Result summary={summary} /> : null}
        {step === "review" && error ? <OrgErrorNotice error={error} /> : null}
      </div>
      <div className="pc-dialog__actions">
        {step === "write" ? (
          <>
            <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
            <Button onClick={review}>{t("invite.review")}</Button>
          </>
        ) : null}
        {step === "review" ? (
          <>
            <Button variant="ghost" disabled={isPending} onClick={() => setStep("write")}>{t("invite.edit")}</Button>
            {parsed.valid.length > 0 ? <Button isLoading={isPending} onClick={() => void send()}>{t("invite.send", { count: parsed.valid.length })}</Button> : null}
          </>
        ) : null}
        {step === "result" ? <Button onClick={onClose}>{t("common.close")}</Button> : null}
      </div>
    </Dialog>
  );
}

interface EmailAreaProps { areaRef: RefObject<HTMLTextAreaElement | null>; value: string; count: number; problem: "empty" | "tooMany" | null; onChange: (value: string) => void }

function EmailArea({ areaRef, value, count, problem, onChange }: EmailAreaProps) {
  const { t } = useTranslation("console");
  return (
    <div className={problem ? "pc-field pc-field--error" : "pc-field"}>
      <label className="pc-field__label" htmlFor="invite-emails">{t("invite.emails")}</label>
      <textarea id="invite-emails" ref={areaRef} className="pc-textarea" rows={8} spellCheck={false} autoCapitalize="none" value={value} placeholder={t("invite.example")} aria-invalid={problem ? true : undefined} aria-describedby="invite-hint invite-problem" onChange={(event) => onChange(event.target.value)} />
      <p className="pc-field__hint pc-num" id="invite-hint">{t("invite.count", { count, max: INVITE_MAX })}</p>
      <p className="pc-field__error" id="invite-problem" role="alert">{problem ? t(`invite.${problem}`, { max: INVITE_MAX }) : null}</p>
    </div>
  );
}

function Review({ parsed, known, role }: { parsed: ParsedEmails; known: number; role: InviteRole }) {
  const { t } = useTranslation("console");
  return (
    <>
      <p className="pc-num"><strong>{t("invite.checked", { valid: parsed.valid.length, invalid: parsed.invalid.length })}</strong></p>
      <p className="pc-caption">{t("invite.asRole", { role: t(`roles.${role}`) })}</p>
      {known > 0 ? <p className="pc-num">{t("invite.known", { count: known })}</p> : null}
      {parsed.duplicates > 0 ? <p className="pc-num">{t("invite.duplicates", { count: parsed.duplicates })}</p> : null}
      {parsed.invalid.length > 0 ? (
        <section>
          <h3 className="pc-subtitle">{t("invite.invalidTitle")}</h3>
          <ul className="pc-invalid">
            {parsed.invalid.map((item, index) => (
              <li key={`${item.line}-${index}`}><span className="pc-num">{t("invite.line", { line: item.line })}</span> {item.text}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Result({ summary }: { summary: InviteSummary }) {
  const { t } = useTranslation("console");
  const lines = (["skippedExisting", "skippedInvalid", "failed"] as const).filter((key) => summary[key] > 0);
  return (
    <>
      <Notice tone={summary.created > 0 ? "success" : "info"}>{t("invite.created", { count: summary.created })}</Notice>
      {lines.length > 0 ? <ul className="pc-effects pc-num">{lines.map((key) => <li key={key}>{t(`invite.${key}`, { count: summary[key] })}</li>)}</ul> : null}
    </>
  );
}
