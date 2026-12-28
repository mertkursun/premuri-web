import { MailX, RotateCcw, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { isManagerRow } from "../../lib/import/previewModel";
import { toApply } from "../../lib/import/serverCheck";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SelectionBar } from "../ui/SelectionBar";
import { StepHead } from "./StepHead";

/** Step 5: what will be made, in which order, what stays out, and the one box that says who may do this. */
export function ConfirmStep({ wizard, onBack }: { wizard: ImportWizardModel; onBack: () => void }) {
  const { tx } = useImportText();
  const { t } = useTranslation("console");
  const { state, dispatch, server, rows, totals, missing, launch } = wizard;
  const [problem, setProblem] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const kind = state.kind ?? "residents";
  const isStaff = kind === "staff";
  const sent = toApply(rows, state.choices).filter((row) => row.decision === "create");
  const relatives = sent.reduce((sum, { values }) => sum + (values.contact1_name === undefined ? 0 : 1) + (values.contact2_name === undefined ? 0 : 1), 0);
  const counts = state.isWithStructure && missing ? missing.counts : null;
  const steps = [
    counts ? [counts.units > 0 ? tx("count.units", { count: counts.units }) : "", counts.rooms > 0 ? tx("count.rooms", { count: counts.rooms }) : "", counts.beds > 0 ? tx("count.beds", { count: counts.beds }) : ""].filter(Boolean).join(", ") : null,
    tx(`noun.${kind}`, { count: totals.create }),
    relatives > 0 ? tx("noun.contacts", { count: relatives }) : null,
  ].filter((item): item is string => item !== null && item !== "");
  const unapproved = rows.filter((row) => isManagerRow(row) && !state.choices.approved.has(row.row) && !state.choices.excluded.has(row.row) && row.status !== "error").length;
  const out = [
    { key: "error", count: totals.error },
    { key: "skip", count: totals.skip },
    { key: "managers", count: unapproved },
    { key: "excluded", count: totals.left - unapproved },
  ].filter((item) => item.count > 0);

  const caregivers = isStaff ? sent.filter((row) => row.values.role === "caregiver").length : 0;
  const seatsLeft = server.seats && server.seats.limit !== null ? Math.max(0, server.seats.limit - server.seats.used) : null;
  const isPeople = kind === "residents" || kind === "patients";

  const send = () => {
    if (!state.isAuthorised) {
      setProblem(tx("confirm.checkFirst"));
      box.current?.focus();
    } else if (server.isDemo) {
      setProblem(t("errors.org.ORG_DEMO_READ_ONLY"));
    } else {
      launch();
    }
  };
  const facts = isStaff
    ? [{ icon: MailX, key: "noInvite" }, { icon: RotateCcw, key: "undo" }]
    : [{ icon: MailX, key: "noMessage" }, ...(isPeople ? [{ icon: ShieldCheck, key: "noCharge" }] : []), { icon: RotateCcw, key: "undo" }];
  return (
    <>
      <StepHead title={tx("confirm.title")} lead={tx("confirm.lead")} />
      <div className="pc-imp-split">
        <div className="pc-stack">
          {isPeople && server.dailyLeft !== null && server.dailyLeft < totals.create ? <Notice tone="warning">{tx("confirm.daily", { left: server.dailyLeft, rest: totals.create - server.dailyLeft })}</Notice> : null}
          {seatsLeft !== null && caregivers > seatsLeft ? <Notice tone="warning">{tx("confirm.seats", { seats: seatsLeft, people: caregivers })}</Notice> : null}
          <section className="pc-card pc-block" aria-labelledby="import-order">
            <h3 id="import-order" className="pc-subtitle">{tx(steps.length > 1 ? "confirm.order" : "confirm.orderOne")}</h3>
            <ol className="pc-imp-order pc-num">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </section>
          {out.length > 0 ? (
            <section className="pc-card pc-block" aria-labelledby="import-out">
              <h3 id="import-out" className="pc-subtitle">{tx("confirm.out")}</h3>
              <ul className="pc-effects pc-num">{out.map((item) => <li key={item.key}>{tx(`confirm.left.${item.key}`, { count: item.count })}</li>)}</ul>
            </section>
          ) : null}
        </div>
        <aside className="pc-card pc-block" aria-label={tx("confirm.good")}>
          <ul className="pc-imp-facts">
            {facts.map(({ icon: Icon, key }) => <li key={key}><Icon size={18} aria-hidden="true" />{tx(`confirm.${key}`)}</li>)}
          </ul>
        </aside>
      </div>
      <div className="pc-card pc-block">
        <div className="pc-check">
          <input ref={box} id="import-authorised" type="checkbox" checked={state.isAuthorised} aria-invalid={problem !== null && !state.isAuthorised ? true : undefined} onChange={(event) => { setProblem(null); dispatch({ type: "authorise", isOn: event.target.checked }); }} />
          <label htmlFor="import-authorised">{tx(isStaff ? "confirm.checkStaff" : kind === "structure" ? "confirm.checkStructure" : "confirm.check")}</label>
        </div>
      </div>
      <SelectionBar summary={tx("preview.summaryLeft", { count: totals.create, left: rows.length - totals.create })} error={problem}>
        <Button variant="ghost" onClick={onBack}>{tx("nav.back")}</Button>
        <Button onClick={send}>{tx(counts ? "confirm.actionWithStructure" : `confirm.action.${kind}`, { count: totals.create })}</Button>
      </SelectionBar>
    </>
  );
}
