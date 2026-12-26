import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useUnitServices } from "../../hooks/facility/queries";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { LIMITS, nameError, rangeError } from "../../lib/facility/forms";
import { facilityCodeOf } from "../../services/facility/call";
import type { OrgResult } from "../../services/orgSession";
import { setUnitServiceType } from "../../services/facility/profile";
import { saveBed, saveRoom, saveUnit } from "../../services/facility/structure";
import { BED_STATUSES, SERVICE_TYPES, UNIT_KINDS, type Bed, type BedStatus, type Room, type ServiceType, type Unit, type UnitKind } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

export type StructureTarget =
  | { kind: "unit"; facilityId: string; unit: Unit | null; nextSort: number }
  | { kind: "room"; unitId: string; room: Room | null; nextSort: number }
  | { kind: "bed"; roomId: string; bed: Bed | null };

const MAX = { unit: LIMITS.unitName, room: LIMITS.roomName, bed: LIMITS.bedLabel } as const;
const initialName = (target: StructureTarget): string => (target.kind === "unit" ? target.unit?.name : target.kind === "room" ? target.room?.name : target.bed?.label) ?? "";
const isNew = (target: StructureTarget): boolean => (target.kind === "unit" ? target.unit : target.kind === "room" ? target.room : target.bed) === null;

/** Adds or renames a unit, a room or a bed (CH24). One form: a name, plus the one thing each kind has of its own. */
export function StructureDialog({ target, onSaved, onClose }: { target: StructureTarget; onSaved: () => void; onClose: () => void }) {
  const { t } = useTranslation("console");
  const [name, setName] = useState(initialName(target));
  const [unitKind, setUnitKind] = useState<UnitKind>(target.kind === "unit" ? (target.unit?.kind ?? "floor") : "floor");
  const [capacity, setCapacity] = useState(target.kind === "room" ? String(target.room?.capacity ?? 1) : "1");
  const [bedStatus, setBedStatus] = useState<BedStatus>(target.kind === "bed" ? (target.bed?.status ?? "active") : "active");
  const [careLevel, setCareLevel] = useState(target.kind === "unit" ? (target.unit?.defaultCareLevel ?? "") : "");
  /* null = not touched: the stored service type (a new unit starts as "care", the server's default) stays. */
  const [service, setService] = useState<ServiceType | null>(null);
  const { orgId } = useOrgScope();
  const services = useUnitServices(orgId);
  const unitId = useRef(target.kind === "unit" ? (target.unit?.id ?? null) : null);
  const storedService = target.kind !== "unit" ? null : target.unit ? (services.data?.find((item) => item.unitId === target.unit?.id)?.serviceType ?? null) : services.data ? "care" : null;
  const [errors, setErrors] = useState<{ name: string | null; capacity: string | null }>({ name: null, capacity: null });
  const { run, isPending, error, reset } = useOrgAction();
  const code = facilityCodeOf(error);
  const isTaken = code === "FACILITY_NAME_TAKEN";

  const save = (): Promise<OrgResult<string>> => {
    const value = name.trim();
    if (target.kind === "unit") return saveUnitAndType(target, value);
    if (target.kind === "room") return saveRoom(target.unitId, { id: target.room?.id ?? null, name: value, capacity: Number(capacity.trim()), sortOrder: target.room?.sortOrder ?? target.nextSort });
    return saveBed(target.roomId, { id: target.bed?.id ?? null, label: value, status: bedStatus });
  };
  /* The unit first, then its service type when it was changed. A second try after a failed type writes the same unit. */
  const saveUnitAndType = async (unit: Extract<StructureTarget, { kind: "unit" }>, value: string): Promise<OrgResult<string>> => {
    const level = careLevel.trim();
    /* An existing unit: the text as it stands ("" clears the stored level). A new one: nothing typed = none. */
    const saved = await saveUnit(unit.facilityId, { id: unitId.current, name: value, kind: unitKind, defaultCareLevel: unitId.current ? level : level || null, sortOrder: unit.unit?.sortOrder ?? unit.nextSort });
    if (!saved.ok) return saved;
    unitId.current = saved.data;
    onSaved();
    if (service === null || service === storedService) return saved;
    const typed = await setUnitServiceType(saved.data, service);
    return typed.ok ? saved : typed;
  };
  const submit = async () => {
    if (isPending) return;
    const next = { name: nameError(name, MAX[target.kind]), capacity: target.kind === "room" ? rangeError(capacity, 1, LIMITS.roomCapacityMax) : null };
    setErrors(next);
    if (next.name || next.capacity) return;
    const result = await run(save, target.kind === "unit" ? [facilityKeys.unitServices(orgId)] : []);
    if (!result.ok) return;
    onSaved();
    onClose();
  };
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    reset();
  };
  return (
    <Dialog title={t(`facility.structure.${target.kind}.${isNew(target) ? "addTitle" : "editTitle"}`)} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          id="structure-name"
          label={t(`facility.structure.${target.kind}.name`)}
          value={name}
          maxLength={MAX[target.kind]}
          autoComplete="off"
          hint={t(`facility.structure.${target.kind}.nameHint`)}
          error={errors.name ? t(`facility.validation.${errors.name}`, { max: MAX[target.kind] }) : isTaken ? t("facility.errors.FACILITY_NAME_TAKEN") : null}
          onChange={(event) => edit(setName)(event.target.value)}
        />
        {target.kind === "unit" ? (
          <>
            <SelectField id="structure-kind" label={t("facility.structure.unit.kind")} value={unitKind} options={UNIT_KINDS.map((value) => ({ value, label: t(`facility.unitKind.${value}`) }))} onChange={edit(setUnitKind)} />
            <TextField id="structure-care-level" label={t("facility.structure.unit.careLevel")} value={careLevel} maxLength={LIMITS.careLevel} autoComplete="off" hint={t("facility.structure.unit.careLevelHint")} onChange={(event) => edit(setCareLevel)(event.target.value)} />
            {storedService ? (
              <SelectField id="structure-service" label={t("facility.structure.unit.serviceType")} value={service ?? storedService} options={SERVICE_TYPES.map((value) => ({ value, label: t(`facility.serviceType.${value}`) }))} hint={t("facility.structure.unit.serviceTypeHint")} onChange={edit<ServiceType>(setService)} />
            ) : (
              <p className="pc-caption" role="status">{t(services.error ? "facility.structure.unit.serviceTypeUnread" : "common.loading")}</p>
            )}
          </>
        ) : null}
        {target.kind === "room" ? (
          <TextField id="structure-capacity" label={t("facility.structure.room.capacity")} value={capacity} inputMode="numeric" autoComplete="off" hint={t("facility.structure.room.capacityHint", { max: LIMITS.roomCapacityMax })} error={errors.capacity ? t("facility.validation.numberRange", { min: 1, max: LIMITS.roomCapacityMax }) : null} onChange={(event) => edit(setCapacity)(event.target.value)} />
        ) : null}
        {target.kind === "bed" ? (
          <SelectField id="structure-status" label={t("facility.structure.bed.status")} value={bedStatus} options={BED_STATUSES.map((value) => ({ value, label: t(`facility.bedStatus.${value}`) }))} hint={t("facility.structure.bed.statusHint")} onChange={edit(setBedStatus)} />
        ) : null}
        {error && !isTaken ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
