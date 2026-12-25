import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { LINE_LABEL_MAX, toE164 } from "../../lib/phone";
import { saveEmergencyLine } from "../../services/contacts";
import type { EmergencyLine, OrgTeam } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import { TextField } from "../ui/TextField";

const ALL = "all";
/** Shown in the fields, so not repeated in a notice under them. */
const FIELD_CODES = ["INVALID_PHONE", "ORG_LINE_SCOPE_TAKEN"];

interface EmergencyLineDialogProps {
  /** Set = this line is changed; null = a new line. */
  line: EmergencyLine | null;
  teams: readonly OrgTeam[];
  onClose: () => void;
}

/** A line is its label, its number and its scope. The scope is chosen once; closing asks first and names the groups. */
export function EmergencyLineDialog({ line, teams, onClose }: EmergencyLineDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [label, setLabel] = useState(line?.label ?? "");
  const [phone, setPhone] = useState(line?.phone ?? "");
  const [scope, setScope] = useState(line?.teamId ?? ALL);
  const [isActive, setIsActive] = useState(line?.isActive ?? true);
  const [problems, setProblems] = useState<{ label?: boolean; phone?: boolean }>({});
  const [isConfirming, setIsConfirming] = useState(false);
  const [takenLabel, setTakenLabel] = useState<string | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const ownTeam = teams.find((team) => team.id === line?.teamId);
  /* An archived team has no open line: it is not offered for a new line, and its line cannot be opened again. */
  const isTeamArchived = line?.teamId != null && (ownTeam?.isArchived ?? false);
  const options = [
    { value: ALL, label: t("lines.scopeAll") },
    ...teams.filter((team) => !team.isArchived || team.id === line?.teamId).map((team) => ({ value: team.id, label: t("lines.scopeTeam", { name: team.name }) })),
    ...(line?.teamId && !ownTeam ? [{ value: line.teamId, label: t("lines.scopeTeam", { name: t("lines.teamUnknown") }) }] : []),
  ];
  const clear = () => {
    reset();
    setTakenLabel(null);
  };
  const save = async (number: string) => {
    const result = await run(async () => {
      const saved = await saveEmergencyLine(orgId, { lineId: line?.lineId ?? null, label: label.trim(), phone: number, teamId: scope === ALL ? null : scope, isActive });
      setTakenLabel(saved.ok ? null : saved.takenLabel);
      return saved;
    }, [keys.emergencyLines(orgId)]);
    setIsConfirming(false);
    if (!result.ok) return;
    showFlash(t(`lines.done.${result.data.status}`, { label: label.trim() }));
    onClose();
  };
  const submit = () => {
    if (isPending) return;
    const number = toE164(phone);
    const found = { label: label.trim() === "", phone: number === null };
    setProblems(found);
    if (found.label) return document.getElementById("line-label")?.focus();
    if (number === null) return document.getElementById("line-phone")?.focus();
    if (line?.isActive && !isActive) return setIsConfirming(true);
    void save(number);
  };
  if (isConfirming && line) {
    return (
      <Dialog title={t("lines.closeTitle", { label: line.label })} onClose={() => setIsConfirming(false)} isLocked={isPending}>
        <p className="pc-num">{t("lines.closeBody", { count: line.groupCount, formatted: format.number(line.groupCount) })}</p>
        <div className="pc-dialog__actions">
          <Button variant="ghost" autoFocus disabled={isPending} onClick={() => setIsConfirming(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" isLoading={isPending} onClick={() => void save(toE164(phone) ?? line.phone)}>{t("lines.closeConfirm")}</Button>
        </div>
      </Dialog>
    );
  }
  const isTaken = error?.code === "ORG_LINE_SCOPE_TAKEN";
  return (
    <Dialog title={t(line ? "lines.dialog.editTitle" : "lines.dialog.addTitle")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          id="line-label"
          label={t("lines.dialog.label")}
          value={label}
          maxLength={LINE_LABEL_MAX}
          autoComplete="off"
          hint={t("lines.dialog.labelHint")}
          error={problems.label ? t("lines.dialog.labelMissing") : null}
          onChange={(event) => {
            setLabel(event.target.value);
            setProblems({ ...problems, label: false });
            clear();
          }}
        />
        <TextField
          id="line-phone"
          className="pc-num"
          label={t("lines.dialog.phone")}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          placeholder={t("lines.dialog.phoneExample")}
          hint={t("lines.dialog.phoneHint")}
          error={problems.phone || error?.code === "INVALID_PHONE" ? t("errors.org.INVALID_PHONE") : null}
          onChange={(event) => {
            setPhone(event.target.value);
            setProblems({ ...problems, phone: false });
            clear();
          }}
        />
        <SelectField
          id="line-scope"
          label={t("lines.dialog.scope")}
          value={scope}
          options={options}
          disabled={line !== null}
          hint={t(line ? "lines.dialog.scopeFixed" : "lines.dialog.scopeHint")}
          error={isTaken ? (takenLabel ? t("lines.dialog.taken", { label: takenLabel }) : t("errors.org.ORG_LINE_SCOPE_TAKEN")) : null}
          onChange={(value) => {
            setScope(value);
            clear();
          }}
        />
        {line ? (
          <Switch
            label={t("lines.dialog.active")}
            hint={isTeamArchived && !line.isActive ? t("lines.dialog.teamArchived") : undefined}
            isOn={isActive}
            isDisabled={isPending || (isTeamArchived && !line.isActive)}
            onChange={(next) => {
              setIsActive(next);
              clear();
            }}
          />
        ) : null}
        {error && !FIELD_CODES.includes(error.code) ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("lines.dialog.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
