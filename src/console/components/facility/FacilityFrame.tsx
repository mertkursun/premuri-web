import { Building2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFacility } from "../../hooks/facility/useFacility";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canManageStaff } from "../../lib/staffModel";
import type { Facility } from "../../types/facility";
import { Button } from "../ui/Button";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { FacilityCreateDialog } from "./FacilityCreateDialog";
import { PickSelect } from "./PickSelect";

interface FacilityFrameProps {
  /** Page actions, to the right of the facility chooser. */
  actions?: (facility: Facility, facilities: readonly Facility[]) => ReactNode;
  children: (facility: Facility, facilities: readonly Facility[]) => ReactNode;
}

/**
 * What every facility page starts with: the facility it is about. Loading, a failed read and "no facility yet" are
 * answered here; with more than one facility a chooser sits in the page bar.
 */
export function FacilityFrame({ actions, children }: FacilityFrameProps) {
  const { t } = useTranslation("console");
  const { role } = useOrgScope();
  const { list, facilities, facility, choose } = useFacility();
  const [isCreating, setIsCreating] = useState(false);
  if (!list.data) return list.error ? <LoadError error={list.error} onRetry={() => void list.refetch()} /> : <LoadingState />;
  if (!facility) {
    const canCreate = canManageStaff(role);
    return (
      <>
        <EmptyState
          icon={Building2}
          title={t("facility.none.title")}
          body={t(canCreate ? "facility.none.body" : "facility.none.bodyReader")}
          action={canCreate ? <Button onClick={() => setIsCreating(true)}>{t("facility.none.create")}</Button> : undefined}
        />
        {isCreating ? <FacilityCreateDialog onClose={() => setIsCreating(false)} onCreated={choose} /> : null}
      </>
    );
  }
  const chooser =
    facilities.length > 1 ? (
      <PickSelect id="facility-choice" label={t("facility.choose")} value={facility.id} options={facilities.map((item) => ({ value: item.id, label: item.name }))} onChange={choose} />
    ) : null;
  const bar = actions?.(facility, facilities);
  return (
    <div className="pc-stack pc-facility">
      {chooser || bar ? (
        <div className="pc-pagebar">
          {chooser ?? <span />}
          <div className="pc-actions">{bar}</div>
        </div>
      ) : null}
      {children(facility, facilities)}
    </div>
  );
}
