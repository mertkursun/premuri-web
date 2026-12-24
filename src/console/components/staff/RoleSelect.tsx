import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { assignableRoles } from "../../lib/staffModel";
import { setMemberRole } from "../../services/staff";
import type { OrgRole, StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";

/** The organization role. Choosing changes nothing yet: the save button does, so an arrow key can never promote anyone. */
export function RoleSelect({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId, role: actor } = useOrgScope();
  const [draft, setDraft] = useState<OrgRole>(member.role);
  const { run, isPending, error, reset } = useOrgAction();
  const roles = member.status === "active" ? assignableRoles(actor, member.role) : [];
  if (roles.length === 0) {
    return (
      <p>
        {t(`roles.${member.role}`)}
        {member.status === "active" ? <span className="pc-cell-sub">{t("staffDetail.ownerOnly")}</span> : null}
      </p>
    );
  }
  const save = async () => {
    const result = await run(() => setMemberRole(member.memberId, draft), [keys.staff(orgId), keys.seats(orgId)]);
    if (result.ok) showFlash(t("staffDetail.roleSaved", { name, role: t(`roles.${draft}`) }));
  };
  return (
    <div className="pc-form">
      <SelectField
        id="member-role"
        label={t("staffDetail.role")}
        value={draft}
        options={roles.map((value) => ({ value, label: t(`roles.${value}`) }))}
        disabled={isPending}
        onChange={(next) => {
          setDraft(next);
          reset();
        }}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
      {draft !== member.role ? <Button variant="soft" isLoading={isPending} onClick={() => void save()}>{t("staffDetail.saveRole")}</Button> : null}
    </div>
  );
}
