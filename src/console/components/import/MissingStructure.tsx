import { Building2, Check } from "lucide-react";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { placeKey } from "../../lib/import/normalize";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { serviceTypeOf } from "../../services/importContract";
import type { ServiceType } from "../../types/facility";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Segment } from "../ui/Segment";

/**
 * Units, rooms and beds the list speaks of and the facility does not have: one answer creates them first, the other
 * brings the people in without a bed. A licence with too few places is said here as well.
 */
export function MissingStructure({ wizard }: { wizard: ImportWizardModel }) {
  const { tx } = useImportText();
  const { state, dispatch, missing, structureRows, over, facts } = wizard;
  const { isWithStructure } = state;
  if (state.kind !== "residents" || !facts.isReady) return null;
  const decide = (isOn: boolean) => dispatch({ type: "withStructure", isOn });
  if (isWithStructure === false) {
    return (
      <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => dispatch({ type: "structureOpen" })}>{tx("structure.change")}</Button>}>{tx("structure.withoutBeds")}</Notice>
    );
  }
  const capacity = over ? (
    <Notice tone="error" action={<>
      <a className="pc-btn pc-btn--outline pc-btn--sm" href={FACILITY_PATHS.settings} target="_blank" rel="noreferrer">{tx("structure.openSettings")}<span className="pc-sr"> {tx("preview.newTab")}</span></a>
      <Button variant="outline" size="sm" onClick={() => dispatch({ type: "recheckAll" })}>{tx("structure.recheck")}</Button>
      {missing ? null : <Button variant="outline" size="sm" onClick={() => decide(false)}>{tx("structure.skip")}</Button>}
    </>}>{tx("structure.capacity", { cap: over.licensed, people: over.people })}</Notice>
  ) : null;
  if (!missing) return capacity ? <div data-structure="">{capacity}</div> : null;

  const { units, rooms, beds } = missing.counts;
  const parts = [units > 0 ? tx("count.units", { count: units }) : "", rooms > 0 ? tx("count.rooms", { count: rooms }) : "", beds > 0 ? tx("count.beds", { count: beds }) : ""].filter(Boolean).join(", ");
  /* A nursing home and a care home decide the service by themselves; a mixed facility, or one whose kind could not be read, says it per unit. */
  const unitNames = facts.kind === null || serviceTypeOf[facts.kind] === null ? [...new Map(missing.rows.filter((row) => row.raw.unit && facts.knownServices[placeKey(row.raw.unit)] === undefined).map((row) => [placeKey(row.raw.unit ?? ""), row.raw.unit ?? ""])).entries()] : [];
  const firstOpen = unitNames.find(([key]) => state.unitServices[key] === undefined)?.[0];
  const faulty = structureRows.filter((row) => row.issues.some((issue) => issue.field !== "service_type")).length;
  const isAccepted = isWithStructure === true;
  return (
    <section className="pc-card pc-block pc-imp-missing" data-accepted={isAccepted || undefined} data-structure="" aria-labelledby="import-missing">
      <div className="pc-imp-missing__head">
        {isAccepted ? <Check size={20} aria-hidden="true" /> : <Building2 size={20} aria-hidden="true" />}
        <h3 id="import-missing" className="pc-subtitle pc-num">{tx(isAccepted ? "structure.accepted" : "structure.missing", { parts })}</h3>
      </div>
      {isAccepted ? null : <p className="pc-caption">{tx("structure.why")}</p>}
      {capacity}
      {faulty > 0 ? <p className="pc-field__error">{tx("structure.faulty", { count: faulty })}</p> : null}
      {unitNames.length > 0 ? (
        <ul className="pc-imp-services">
          {unitNames.map(([key, name]) => (
            <li key={key} data-open-service={key === firstOpen ? "" : undefined}>
              <span>{name}</span>
              <Segment<ServiceType> label={tx("structure.serviceOf", { unit: name })} value={state.unitServices[key] ?? null} options={(["care", "residential"] as const).map((service) => ({ value: service, label: tx(`options.service_type.${service}`) }))} onChange={(service) => dispatch({ type: "unitService", unit: key, service })} />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="pc-actions">
        {isAccepted ? <Button variant="ghost" size="sm" onClick={() => dispatch({ type: "structureOpen" })}>{tx("structure.cancel")}</Button> : (
          <>
            <Button variant="soft" onClick={() => {
              if (firstOpen === undefined) decide(true);
              else document.querySelector<HTMLElement>("[data-open-service] button")?.focus();
            }}>{tx("structure.create")}</Button>
            <Button variant="outline" onClick={() => decide(false)}>{tx("structure.skip")}</Button>
          </>
        )}
      </div>
    </section>
  );
}
