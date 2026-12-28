import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { OrgMix } from "../../hooks/facility/useOrgMix";
import { useImportText } from "../../hooks/import/useImportText";
import { useImportWizard } from "../../hooks/import/useImportWizard";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useUnsavedGuard } from "../../hooks/useUnsavedGuard";
import { STEPS, type WizardState } from "../../lib/import/wizard";
import type { ImportRecord, ImportState } from "../../services/importContract";
import type { Facility } from "../../types/facility";
import { ColumnsStep } from "./ColumnsStep";
import { ConfirmStep } from "./ConfirmStep";
import { FileStep } from "./FileStep";
import { ImportStepper } from "./ImportStepper";
import { KindStep } from "./KindStep";
import { PreviewStep } from "./PreviewStep";
import { PastResult } from "./PastResult";
import { ResultStep } from "./ResultStep";
import { RunStep } from "./RunStep";

const ENTER = { duration: 0.3, ease: [0.2, 0, 0, 1] } as const;

interface ImportWizardProps { mix: OrgMix; server: ImportState; facilities: readonly Facility[]; initial: WizardState; onAddFacility: () => void }

/** The steps under each other's frame: the list of steps, the heading that takes the focus, the step itself. */
export function ImportWizard({ mix, server, facilities, initial, onAddFacility }: ImportWizardProps) {
  const { tx } = useImportText();
  const { orgId } = useOrgScope();
  const wizard = useImportWizard(orgId, server, initial);
  const { state, dispatch } = wizard;
  const [past, setPast] = useState<ImportRecord | null>(null);
  const [isResultSaved, setIsResultSaved] = useState(false);
  const { step } = state;

  const isRunning = step === "run" && state.run?.status === "running";
  const hasLeftRows = step === "result" && !isResultSaved && wizard.all.some((row) => !["created", "exists"].includes(state.run?.parts.at(-1)?.results.get(row.row)?.status ?? state.session.settled.get(row.row)?.status ?? ""));
  const mark = useUnsavedGuard(tx(isRunning ? "leave.running" : step === "result" ? "leave.result" : "leave.file"));
  const isDirty = isRunning || hasLeftRows || (state.source !== null && step !== "result");
  useEffect(() => mark("import", isDirty), [mark, isDirty]);

  /* A new step: its heading takes the focus and the page starts at the top. Not on the first render, where the page title has it. */
  const heading = useRef<HTMLDivElement>(null);
  const place = `${step} ${past?.id ?? ""}`;
  const last = useRef(place);
  const [isBack, setIsBack] = useState(false);
  useEffect(() => {
    if (last.current === place) return;
    last.current = place;
    window.scrollTo?.({ top: 0 });
    heading.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [place]);
  const goBack = (to?: (typeof STEPS)[number]) => {
    setIsBack(true);
    dispatch(to ? { type: "goBack", to } : { type: "back" });
  };

  if (past) {
    return (
      <div ref={heading}>
        <PastResult record={past} onClose={() => setPast(null)} />
      </div>
    );
  }
  const body = () => {
    switch (step) {
      case "kind": return <KindStep mix={mix} facilities={facilities} wizard={wizard} onAddFacility={onAddFacility} onOpen={setPast} />;
      case "file": return <FileStep wizard={wizard} facilities={facilities} onBack={() => goBack()} />;
      case "columns": return <ColumnsStep wizard={wizard} onBack={() => goBack()} />;
      case "preview": return <PreviewStep wizard={wizard} onBack={() => goBack()} />;
      case "confirm": return <ConfirmStep wizard={wizard} onBack={() => goBack()} />;
      case "run": return <RunStep wizard={wizard} />;
      case "result": return <ResultStep wizard={wizard} onSaved={() => setIsResultSaved(true)} onReset={() => dispatch({ type: "reset" })} />;
    }
  };
  return (
    <div className="pc-stack pc-imp" ref={heading}>
      <ImportStepper step={step} isLocked={step === "run" || step === "result" || state.run !== null} onGo={goBack} />
      <motion.div key={step} className="pc-stack" initial={{ opacity: 0, y: isBack ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={ENTER} onAnimationComplete={() => setIsBack(false)}>
        {body()}
      </motion.div>
    </div>
  );
}
