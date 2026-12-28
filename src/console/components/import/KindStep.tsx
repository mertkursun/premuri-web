import { Building2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OrgMix } from "../../hooks/facility/useOrgMix";
import { useFacilityFacts, usePeopleCount } from "../../hooks/import/useImportFacts";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import type { Audience } from "../../lib/import/wizard";
import { audienceOf, facilityFor, kindsFor } from "../../lib/import/wizardSelectors";
import { importHref } from "../../routes/importPath";
import { goTo } from "../../routes/location";
import type { ImportKind, ImportRecord } from "../../services/importContract";
import { toOrgError } from "../../services/errors";
import type { Facility } from "../../types/facility";
import { PickSelect } from "../facility/PickSelect";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Segment } from "../ui/Segment";
import { EmptyState, LoadingState } from "../ui/states";
import { ImportHistory, OpenImports } from "./ImportHistory";
import { KindCard } from "./KindCard";
import { StepHead } from "./StepHead";

interface KindStepProps { mix: OrgMix; facilities: readonly Facility[]; wizard: ImportWizardModel; onAddFacility: () => void; onOpen: (record: ImportRecord) => void }

/** Step 1: which list. The order of the cards is the order that works. */
export function KindStep({ mix, facilities, wizard, onAddFacility, onOpen }: KindStepProps) {
  const { tx, failure, lang } = useImportText();
  const { t } = useTranslation("console");
  const { state, dispatch, server, orgId } = wizard;
  const audience = audienceOf(mix, state.audience);
  const isFacility = audience === "facility";
  const facility = isFacility ? (facilities.find((item) => item.id === state.facilityId) ?? facilities[0] ?? null) : null;
  const facts = useFacilityFacts(orgId, facility?.id ?? null);
  const people = usePeopleCount(orgId, facility?.id ?? null, audience === "home" || facility !== null);
  const isDemo = server.isDemo;
  const isBlocked = server.blockedBy !== null && server.blockedBy !== "ORG_DEMO_READ_ONLY";

  const start = (kind: ImportKind) => {
    if (!audience) return;
    const about = facilityFor(kind, audience, facilities, facility?.id ?? null);
    if (about.isMissing) return;
    goTo(importHref(kind, { for: kind === "contacts" && mix === "mixed" ? audience : null, facility: about.id }), { replace: true });
    dispatch({ type: "kind", kind, audience, facilityId: about.id });
  };

  /* Null = not known (yet): then nothing is claimed and nothing is suggested. */
  const structure = facts.structure.data;
  const hasRecords: Record<ImportKind, boolean | null> = {
    structure: structure ? structure.beds.length > 0 : null,
    residents: people.data === undefined ? null : people.data > 0,
    patients: people.data === undefined ? null : people.data > 0,
    contacts: null,
    staff: server.seats ? server.seats.used > 0 : null,
  };
  const known: Partial<Record<ImportKind, string>> = {
    ...(structure ? { structure: structure.units.length === 0 ? tx("kind.none") : tx("kind.has.structure", { units: tx("count.units", { count: structure.units.length }), rooms: tx("count.rooms", { count: structure.rooms.length }), beds: tx("count.beds", { count: structure.beds.length }) }) } : {}),
    ...(people.data === undefined ? {} : { residents: people.data === 0 ? tx("kind.none") : tx("kind.has.residents", { count: people.data }), patients: people.data === 0 ? tx("kind.none") : tx("kind.has.patients", { count: people.data }) }),
    ...(server.seats ? { staff: server.seats.used === 0 ? tx("kind.none") : tx("kind.has.staff", { count: server.seats.used }) } : {}),
  };
  const kinds = audience ? kindsFor(audience, server.kinds) : [];
  const suggested = kinds.find((kind) => hasRecords[kind] === false) ?? null;
  const isWithoutFacility = isFacility && facilities.length === 0;
  const isLoading = audience !== null && !isWithoutFacility && people.isPending;

  const cards = () => {
    if (isBlocked) return <Notice tone="error">{failure(toOrgError({ code: "P0001", message: server.blockedBy }))}</Notice>;
    if (!audience) return null;
    if (isLoading) return <LoadingState />;
    const shown = isWithoutFacility ? kinds.filter((kind) => kind === "staff") : kinds;
    return (
      <>
        {isWithoutFacility ? <EmptyState icon={Building2} title={tx("noFacility.title")} body={tx("noFacility.body")} action={<Button onClick={onAddFacility}>{tx("noFacility.add")}</Button>} /> : null}
        {isFacility && !isWithoutFacility ? <p className="pc-caption">{tx("kind.oneList")}</p> : null}
        <ol className="pc-imp-kinds">
          {shown.map((kind, index) => (
            <KindCard key={kind} kind={kind} number={index + 1} audience={audience} facilityKind={facts.kind} known={known[kind] ?? null} isSuggested={suggested === kind} isWaiting={kind === "contacts" && people.data === 0} lang={lang} onStart={() => start(kind)} />
          ))}
        </ol>
      </>
    );
  };

  return (
    <>
      <StepHead title={tx("kind.title")} lead={tx("kind.lead")}>
        {facility && facilities.length > 1 ? <PickSelect id="import-facility" label={t("facility.choose")} value={facility.id} options={facilities.map((item) => ({ value: item.id, label: item.name }))} onChange={(id) => dispatch({ type: "facility", facilityId: id })} /> : null}
      </StepHead>
      {isDemo ? <Notice tone="info">{tx("demo.try")}</Notice> : null}
      {isBlocked ? null : <OpenImports records={server.openImports} orgId={orgId} />}
      {mix === "mixed" ? (
        <div className="pc-imp-who">
          <p className="pc-subtitle" id="import-who">{tx("mixed.title")}</p>
          <Segment<Audience> label={tx("mixed.title")} value={audience} options={[{ value: "facility", label: tx("mixed.facility") }, { value: "home", label: tx("mixed.home") }]} onChange={(next) => dispatch({ type: "audience", audience: next })} />
        </div>
      ) : null}
      {cards()}
      <ImportHistory records={server.recentImports} onOpen={onOpen} />
      <p className="pc-caption">{tx("never")}</p>
    </>
  );
}
