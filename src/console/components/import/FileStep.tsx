import { FileSpreadsheet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFacilityFacts } from "../../hooks/import/useImportFacts";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { fileErrorText } from "../../lib/import/issueText";
import { sampleUrl } from "../../lib/import/samples";
import type { Facility } from "../../types/facility";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { FileDrop } from "./FileDrop";
import { StepHead } from "./StepHead";
import { useDiscardGuard } from "./useDiscardGuard";

/** Step 2: the file. Once it is read the wizard moves on by itself, so there is no "next" here. */
export function FileStep({ wizard, facilities, onBack }: { wizard: ImportWizardModel; facilities: readonly Facility[]; onBack: () => void }) {
  const { tx, say, lang } = useImportText();
  const { state, dispatch, orgId } = wizard;
  const { reading, source, facilityId } = state;
  const kind = state.kind ?? "residents";
  const facts = useFacilityFacts(orgId, facilityId);
  const { guard, dialog } = useDiscardGuard(state.edits);
  const [isMany, setIsMany] = useState(false);
  const problem = useRef<HTMLDivElement>(null);
  const failed = isMany ? tx("file.oneOnly") : reading.status === "failed" ? say(fileErrorText(reading.code, reading.count, lang)) : null;
  useEffect(() => {
    if (failed) problem.current?.focus();
  }, [failed]);

  const take = (files: readonly File[]) => {
    const [file] = files;
    if (!file) return;
    setIsMany(files.length > 1);
    if (files.length === 1) guard(() => void wizard.readFile(file));
  };
  const paste = (text: string) => {
    setIsMany(false);
    guard(() => void wizard.readPaste(tx("file.pasted"), text));
  };
  const facility = facilities.length > 1 ? facilities.find((item) => item.id === facilityId) : undefined;
  return (
    <>
      <StepHead title={tx(`file.title.${kind}`)} lead={facility?.name} />
      <div className="pc-imp-split">
        <div className="pc-stack">
          <div ref={problem} tabIndex={-1} className="pc-imp-focus">{failed ? <Notice tone="error">{failed}</Notice> : null}</div>
          {source && reading.status === "idle" ? (
            <div className="pc-card pc-imp-file">
              <FileSpreadsheet size={20} aria-hidden="true" />
              <p className="pc-cell-name">{source.name}</p>
              <Button onClick={() => dispatch({ type: "toColumns" })}>{tx("file.continue")}</Button>
            </div>
          ) : null}
          <FileDrop reading={reading.status === "reading" ? reading.name : null} onFiles={take} onPaste={paste} onCancel={() => dispatch({ type: "readCancelled" })} />
        </div>
        <aside className="pc-card pc-block" aria-labelledby="import-guide">
          <h3 id="import-guide" className="pc-subtitle">{tx("guide.title")}</h3>
          <dl className="pc-imp-guide">
            {(["required", "suggested", "optional"] as const).map((level) => (
              <div key={level}>
                <dt>{tx(`guide.${level}`)}</dt>
                <dd>{tx(`guide.${kind}.${level}`)}</dd>
              </div>
            ))}
          </dl>
          <p className="pc-actions">
            <a className="pc-link" href={sampleUrl(kind, facts.kind, lang, "xlsx")} download>{tx(`kind.sample.${kind}`)}</a>
            <a className="pc-link" href={sampleUrl(kind, facts.kind, lang, "csv")} download>{tx("guide.csv")}</a>
          </p>
          <p className="pc-caption">{tx("never")}</p>
        </aside>
      </div>
      <div className="pc-actions"><Button variant="ghost" onClick={onBack}>{tx("nav.back")}</Button></div>
      {dialog}
    </>
  );
}
