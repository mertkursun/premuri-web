import { useQueryClient } from "@tanstack/react-query";
import { Layers, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { ImportEntry } from "../../../components/import/ImportEntry";
import { StructureDialog, type StructureTarget } from "../../../components/facility/StructureDialog";
import { StructureTree, type TreeActions } from "../../../components/facility/StructureTree";
import { Button } from "../../../components/ui/Button";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useResidents, useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { buildBedMap } from "../../../lib/facility/bedMap";
import { archiveUnit, deleteStructure } from "../../../services/facility/structure";
import type { Facility, Unit } from "../../../types/facility";

type Confirm = { kind: "archive"; unit: Unit } | { kind: "delete"; what: "room" | "bed"; id: string; label: string; occupant: string | null };

/** `/console/facility/structure` (CH24): units, rooms and beds. Owner and manager only. */
export function StructurePage() {
  return <FacilityFrame>{(facility) => <Structure facility={facility} />}</FacilityFrame>;
}

function Structure({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const structure = useStructure(orgId, facility.id);
  const residents = useResidents(orgId, facility.id);
  const [target, setTarget] = useState<StructureTarget | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  if (!structure.data) return structure.error ? <LoadError error={structure.error} onRetry={() => void structure.refetch()} /> : <LoadingState />;
  const refresh = [facilityKeys.structure(orgId, facility.id), facilityKeys.overview(orgId, facility.id)];
  const reload = () => refresh.forEach((queryKey) => void client.invalidateQueries({ queryKey }));
  /* Who lies where is shown when it could be read; the tree works without it. */
  const map = buildBedMap(structure.data, residents.data ?? [], true);
  const occupantOf = (bedIds: readonly string[]) => residents.data?.find((resident) => resident.bedId !== null && bedIds.includes(resident.bedId))?.displayName ?? null;
  const actions: TreeActions = {
    editUnit: (unit) => setTarget({ kind: "unit", facilityId: facility.id, unit, nextSort: unit.sortOrder }),
    archiveUnit: (unit) => setConfirm({ kind: "archive", unit }),
    addRoom: (unit, nextSort) => setTarget({ kind: "room", unitId: unit.id, room: null, nextSort }),
    editRoom: (room) => setTarget({ kind: "room", unitId: room.unitId, room, nextSort: room.sortOrder }),
    deleteRoom: (room) => setConfirm({ kind: "delete", what: "room", id: room.id, label: room.name, occupant: occupantOf(structure.data.beds.filter((bed) => bed.roomId === room.id).map((bed) => bed.id)) }),
    addBed: (room) => setTarget({ kind: "bed", roomId: room.id, bed: null }),
    editBed: (room, bed) => setTarget({ kind: "bed", roomId: room.id, bed }),
    deleteBed: (room, bed) => setConfirm({ kind: "delete", what: "bed", id: bed.id, label: `${room.name} · ${bed.label}`, occupant: occupantOf([bed.id]) }),
  };
  const addUnit = (
    <Button onClick={() => setTarget({ kind: "unit", facilityId: facility.id, unit: null, nextSort: structure.data.units.length })}>
      <Plus size={16} aria-hidden="true" />
      {t("facility.structure.addUnit")}
    </Button>
  );
  const entry = <ImportEntry kind="structure" facility={facility.id} />;
  return (
    <>
      {map.length === 0 ? (
        <EmptyState icon={Layers} title={t("facility.structure.emptyTitle")} body={t("facility.structure.emptyBody")} action={<div className="pc-actions">{addUnit}{entry}</div>} />
      ) : (
        <>
          <div className="pc-pagebar">
            <p className="pc-caption">{t("facility.structure.note")}</p>
            <div className="pc-actions">
              {entry}
              {addUnit}
            </div>
          </div>
          <StructureTree units={map} actions={actions} />
        </>
      )}
      {target ? <StructureDialog target={target} onSaved={reload} onClose={() => setTarget(null)} /> : null}
      {confirm?.kind === "archive" ? (
        <ConfirmDialog
          title={t(confirm.unit.isArchived ? "facility.structure.restoreTitle" : "facility.structure.archiveTitle", { name: confirm.unit.name })}
          confirmLabel={t(confirm.unit.isArchived ? "facility.structure.restoreConfirm" : "facility.structure.archiveConfirm")}
          refresh={[...refresh, facilityKeys.unitStaff(orgId), facilityKeys.shiftsOf(orgId)]}
          onConfirm={() => archiveUnit(confirm.unit.id, !confirm.unit.isArchived)}
          onClose={() => setConfirm(null)}
        >
          <p>{t(confirm.unit.isArchived ? "facility.structure.restoreBody" : "facility.structure.archiveBody")}</p>
        </ConfirmDialog>
      ) : null}
      {confirm?.kind === "delete" ? (
        <ConfirmDialog title={t(`facility.structure.${confirm.what}.deleteTitle`, { label: confirm.label })} confirmLabel={t(`facility.structure.${confirm.what}.deleteConfirm`)} isDanger isBlocked={confirm.occupant !== null} refresh={refresh} onConfirm={() => deleteStructure(confirm.what, confirm.id)} onClose={() => setConfirm(null)}>
          <p>{confirm.occupant ? t("facility.structure.occupied", { name: confirm.occupant }) : t("facility.structure.deleteBody")}</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
