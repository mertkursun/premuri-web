import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { setCoordinatorUnits } from "../../services/facility/staff";
import type { CoordinatorUnit, Unit } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

interface Person { memberId: string; name: string }

function ScopeDialog({ person, units, initial, onClose }: { person: Person; units: readonly Unit[]; initial: readonly string[]; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [chosen, setChosen] = useState<readonly string[]>(initial);
  const { run, isPending, error } = useOrgAction();
  const save = async () => {
    if (isPending) return;
    const result = await run(() => setCoordinatorUnits(person.memberId, chosen), [facilityKeys.coordinatorUnits(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.staff.scope.title", { name: person.name })} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        <fieldset className="pc-fieldset">
          <legend className="pc-field__label">{t("facility.staff.scope.legend")}</legend>
          {units.map((unit) => (
            <label key={unit.id} className="pc-option">
              <input type="checkbox" checked={chosen.includes(unit.id)} onChange={() => setChosen(chosen.includes(unit.id) ? chosen.filter((id) => id !== unit.id) : [...chosen, unit.id])} />
              <span>{unit.name}</span>
            </label>
          ))}
        </fieldset>
        <p className="pc-caption">{t("facility.staff.scope.hint")}</p>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button isLoading={isPending} onClick={() => void save()}>{t("facility.common.save")}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Which units each coordinator sees (owner and manager). No unit chosen = the whole organisation. */
export function CoordinatorScope({ people, units, scopes }: { people: readonly Person[]; units: readonly Unit[]; scopes: readonly CoordinatorUnit[] }) {
  const { t } = useTranslation("console");
  const [editing, setEditing] = useState<Person | null>(null);
  if (people.length === 0) return null;
  const unitIdsOf = (memberId: string) => scopes.filter((row) => row.memberId === memberId).map((row) => row.unitId);
  return (
    <section className="pc-card pc-block" aria-labelledby="pc-scope-title">
      <h2 id="pc-scope-title" className="pc-subtitle">{t("facility.staff.scope.heading")}</h2>
      <ul className="pc-lines">
        {people.map((person) => {
          const names = unitIdsOf(person.memberId).flatMap((id) => units.find((unit) => unit.id === id)?.name ?? []);
          return (
            <li key={person.memberId}>
              <span className="pc-cell-name pc-lines__grow">{person.name}</span>
              <span className="pc-cell-muted">{names.length > 0 ? names.join(", ") : t("facility.staff.scope.whole")}</span>
              <button type="button" className="pc-link" onClick={() => setEditing(person)} aria-label={t("facility.staff.scope.editOf", { name: person.name })}>{t("facility.staff.scope.edit")}</button>
            </li>
          );
        })}
      </ul>
      {editing ? <ScopeDialog person={editing} units={units} initial={unitIdsOf(editing.memberId)} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}
