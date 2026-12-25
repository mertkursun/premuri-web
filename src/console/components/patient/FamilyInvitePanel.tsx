import { Copy } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { splitCode } from "../../lib/patientForm";
import { createFamilyInvite } from "../../services/patients";
import { FAMILY_ROLES, type FamilyRole } from "../../types/org";
import { useCopy } from "../auth/useCopy";
import { Button } from "../ui/Button";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";

/** A code that was created in this page and is still on screen. */
export interface FamilyCode { role: FamilyRole; code: string }

interface FamilyInvitePanelProps {
  groupId: string;
  initialRole?: FamilyRole;
  /** A code created a step earlier: shown again instead of making the person create (and so end) another one. */
  initial?: FamilyCode | null;
  onCode?: (invite: FamilyCode) => void;
}

/** A family code for one role. Creating a new code ends the previous one of that role, and the text says so. */
export function FamilyInvitePanel({ groupId, initialRole = "viewer", initial = null, onCode }: FamilyInvitePanelProps) {
  const { t } = useTranslation("console");
  const [role, setRole] = useState<FamilyRole>(initial?.role ?? initialRole);
  const [code, setCode] = useState<string | null>(initial?.code ?? null);
  const { run, isPending, error, reset } = useOrgAction();
  const { isCopied, copy } = useCopy();
  const create = async () => {
    const result = await run(() => createFamilyInvite(groupId, role));
    if (!result.ok) return;
    setCode(result.data);
    onCode?.({ role, code: result.data });
  };
  return (
    <section className="pc-invite" aria-labelledby="family-invite-title">
      <h2 className="pc-subtitle" id="family-invite-title">{t("familyInvite.title")}</h2>
      <p className="pc-caption">{t("familyInvite.lead")}</p>
      <SelectField
        id="family-role"
        label={t("familyInvite.role")}
        value={role}
        options={FAMILY_ROLES.map((value) => ({ value, label: t(`familyInvite.roles.${value}`) }))}
        hint={t(`familyInvite.hint.${role}`)}
        disabled={isPending}
        onChange={(next) => {
          setRole(next);
          setCode(null);
          reset();
        }}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
      <div role="status">
        {code ? (
          <p className="pc-code">
            <span className="pc-sr">{t("familyInvite.codeLabel", { role: t(`familyInvite.roles.${role}`) })}</span>
            <span className="pc-num" translate="no">{splitCode(code)}</span>
          </p>
        ) : null}
      </div>
      <div className="pc-actions">
        {code ? (
          <Button variant="soft" onClick={() => void copy(code)}>
            <Copy size={16} aria-hidden="true" />
            {t(isCopied ? "common.copied" : "familyInvite.copy")}
          </Button>
        ) : null}
        <Button variant={code ? "ghost" : "soft"} isLoading={isPending} onClick={() => void create()}>
          {t(code ? "familyInvite.renew" : "familyInvite.create")}
        </Button>
      </div>
      {code ? <p className="pc-caption">{t("familyInvite.renewNote")}</p> : null}
    </section>
  );
}
