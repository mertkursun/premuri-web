import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useStaffLinks } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { goTo } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { countGroupFutureShifts, revokeConsent } from "../../services/patients";
import type { OrgPatient } from "../../types/org";
import { ConfirmByName } from "../ui/ConfirmByName";

/** Ends the organization's access to a group: effects with live counts, then the patient's name (owner and manager only). */
export function RevokeDialog({ patient, groupId, onClose }: { patient: OrgPatient; groupId: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const links = useStaffLinks(orgId);
  const shifts = useQuery({ queryKey: [...keys.org(orgId), "futureShifts", groupId], queryFn: () => countGroupFutureShifts(groupId, new Date().toISOString()), gcTime: 0 });
  const { run, isPending, error } = useOrgAction();
  const staff = links.data?.filter((link) => link.groupId === groupId).length;
  const confirm = async () => {
    const result = await run(() => revokeConsent(groupId), [keys.org(orgId)]);
    if (!result.ok) return;
    showFlash(t(result.data.hasNewOwner ? "revoke.doneFamily" : "revoke.doneArchived", { name: patient.displayName }));
    goTo(PATHS.home);
  };
  return (
    <ConfirmByName title={t("revoke.title", { name: patient.displayName })} name={patient.displayName} confirmLabel={t("revoke.confirm")} isPending={isPending} error={error} onConfirm={() => void confirm()} onClose={onClose}>
      <ul className="pc-effects">
        <li>{t("revoke.access")}</li>
        <li className="pc-num">{staff === undefined ? t("revoke.staffAll") : t("revoke.staff", { count: staff })}</li>
        <li className="pc-num">{shifts.data?.ok ? t("revoke.shifts", { count: shifts.data.data }) : t("revoke.shiftsAll")}</li>
        <li>{t("revoke.owner")}</li>
        <li>{t("revoke.purge")}</li>
      </ul>
      <p className="pc-caption">{t("confirm.final")}</p>
    </ConfirmByName>
  );
}
