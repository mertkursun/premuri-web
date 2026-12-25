import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { TEAM_NAME_MAX } from "../../lib/teamModel";
import type { OrgResult } from "../../services/orgSession";
import type { OrgTeam } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

interface TeamDialogProps {
  /** Set = a new name for this team; unset = a new team. */
  team?: OrgTeam;
  onSave: (name: string) => Promise<OrgResult<unknown>>;
  onClose: () => void;
}

/** A team is its name and nothing else: no kind to choose (product decision 2026-12-25). */
export function TeamDialog({ team, onSave, onClose }: TeamDialogProps) {
  const { t } = useTranslation("console");
  const [name, setName] = useState(team?.name ?? "");
  const [isMissing, setIsMissing] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const isTaken = error?.code === "ORG_TEAM_NAME_TAKEN";
  const submit = async () => {
    if (isPending) return;
    const value = name.trim();
    setIsMissing(value === "");
    if (value === "") return;
    const result = await run(() => onSave(value));
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t(team ? "teams.dialog.renameTitle" : "teams.dialog.createTitle")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          id="team-name"
          label={t("teams.dialog.name")}
          value={name}
          maxLength={TEAM_NAME_MAX}
          autoComplete="off"
          hint={t("teams.dialog.nameHint", { max: TEAM_NAME_MAX })}
          error={isMissing ? t("teams.dialog.nameMissing") : isTaken ? t("teams.dialog.nameTaken") : null}
          onChange={(event) => {
            setName(event.target.value);
            setIsMissing(false);
            reset();
          }}
        />
        {error && !isTaken ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t(team ? "teams.dialog.rename" : "teams.dialog.create")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
