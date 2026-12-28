import { useTranslation } from "react-i18next";
import { BriefingButton } from "../../components/briefing/BriefingButton";
import { ManageView } from "../../components/overview/ManageView";
import { ImportEntry } from "../../components/import/ImportEntry";
import { NewPatientLink } from "../../components/overview/NewPatientLink";
import { OperationsView } from "../../components/overview/OperationsView";
import { StepWaiting } from "../../components/staff/StepWaiting";
import { Segment } from "../../components/ui/Segment";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

type View = "operations" | "manage" | "consent";
const parseView = (raw: string | null): View => (raw === "manage" || raw === "consent" ? raw : "operations");

/** `/console`: the operation, the register (`?view=manage`) and the consents (`?view=consent`) (DESIGN-CONSOLE §8.4, §8.6). */
export function OverviewPage() {
  const { t } = useTranslation("console");
  const { query } = useConsoleLocation();
  const view = parseView(query.get("view"));
  return (
    <div className="pc-stack">
      <StepWaiting />
      <div className="pc-pagebar">
        <Segment
          label={t("overview.views")}
          value={view}
          options={[
            { value: "operations", label: t("overview.view.operations") },
            { value: "manage", label: t("overview.view.manage") },
            { value: "consent", label: t("overview.view.consent") },
          ]}
          onChange={(next) => goTo(withQuery(PATHS.home, { view: next === "operations" ? null : next }))}
        />
        <div className="pc-actions">
          {view === "operations" ? <BriefingButton /> : null}
          <ImportEntry kind="patients" />
          <NewPatientLink />
        </div>
      </div>
      {view === "operations" ? <OperationsView /> : <ManageView key={view} onlyWaiting={view === "consent"} />}
    </div>
  );
}
