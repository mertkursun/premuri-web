import { FileSpreadsheet } from "lucide-react";
import { useRef, useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { useOrgScope } from "../../hooks/useOrgScope";
import { fileErrorText } from "../../lib/import/issueText";
import { MAX_HEADER_ROW } from "../../lib/import/limits";
import { isRepeatedHeader, mapHints, mappingIssues, type MappingIssue } from "../../lib/import/mapColumns";
import type { StaffRole } from "../../lib/import/normalize";
import type { Field } from "../../lib/import/types";
import { PickSelect } from "../facility/PickSelect";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SelectionBar } from "../ui/SelectionBar";
import { LoadError } from "../ui/states";
import { ColumnMapTable } from "./ColumnMapTable";
import { StepHead } from "./StepHead";
import { useDiscardGuard } from "./useDiscardGuard";
import { useTranslation } from "react-i18next";

const DEFAULT_ROLES = ["caregiver", "coordinator"] as const satisfies readonly StaffRole[];
const HEADER_WORDS = 4;
/** At most two at a time: what stops the import, then what goes on from before, then what is good to know (design §8.3). */
const MAX_NOTICES = 2;

/** Step 3: which column is what. */
export function ColumnsStep({ wizard, onBack }: { wizard: ImportWizardModel; onBack: () => void }) {
  const { tx, say, lang } = useImportText();
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const { state, dispatch, seen, earlier } = wizard;
  const { source, columns, headerRow } = state;
  const { guard, dialog } = useDiscardGuard(state.edits);
  const [problem, setProblem] = useState<string | null>(null);
  const [spoken, setSpoken] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const kind = state.kind;
  const sheet = source?.sheets[state.sheet];
  if (!kind || !source || !sheet) return null;

  const header = headerRow === null ? [] : (sheet.rows[headerRow] ?? []);
  const data = headerRow === null ? [] : sheet.rows.slice(headerRow + 1).filter((row) => row.some((cell) => cell !== null && cell !== "") && !isRepeatedHeader(row, header));
  const isUsable = sheet.issue === null && data.length > 0;
  const fieldNames = (fields: readonly Field[]) => fields.map((field) => tx(`fields.${field}`)).join(" / ");

  const describe = (issue: MappingIssue): string => {
    if (issue.type === "missing") return tx("map.missing", { field: fieldNames(issue.anyOf) });
    if (issue.type === "conflict") return tx("map.conflict", { fields: fieldNames(issue.fields) });
    return tx("map.pending", { count: issue.columns.length });
  };
  const focusOn = (issue: MappingIssue) => {
    const find = (selector: string) => body.current?.querySelector<HTMLElement>(selector);
    const column = issue.type === "conflict" ? columns.find((item) => item.field === issue.fields[1])?.index : undefined;
    /* A collapsed group on a narrow screen opens first, or its field could not take the focus. */
    const target = issue.type === "unconfirmed" ? find("[data-confirm]") : (column === undefined ? find('[data-state="unknown"] select') : find(`[data-column="${column}"] select`)) ?? find("[data-column] select");
    target?.closest("details")?.setAttribute("open", "");
    target?.focus();
  };
  const next = () => {
    if (sheet.issue !== null || headerRow === null || data.length === 0) {
      setProblem(tx(headerRow === null && sheet.issue === null ? "map.headerMissing" : "map.noRows"));
      body.current?.querySelector<HTMLElement>("#import-header, #import-sheet")?.focus();
      return;
    }
    const [issue] = mappingIssues(kind, columns);
    if (issue) {
      setProblem(describe(issue));
      focusOn(issue);
      return;
    }
    if (seen.open && !earlier.data) {
      setProblem(tx("file.resumeWait"));
      return;
    }
    dispatch({ type: "preview", session: wizard.sessionFor() });
  };
  const assign = (column: number, field: Field | null) => {
    const owner = field === null ? undefined : columns.find((item) => item.field === field && item.index !== column);
    guard(() => {
      setProblem(null);
      setSpoken(owner && field ? tx("map.moved", { field: tx(`fields.${field}`), column: owner.header || tx("map.unnamed", { n: owner.index + 1 }) }) : "");
      dispatch({ type: "assign", column, field });
    });
  };

  const hints = headerRow === null ? [] : mapHints(columns, sheet.rows, headerRow);
  const left = seen.open ? Math.max(0, seen.open.rowTotal - seen.open.doneRows) : 0;
  const notices = [
    sheet.issue ? <Notice key="issue" tone="error">{say(fileErrorText(sheet.issue, sheet.count, lang))}</Notice> : !isUsable && headerRow !== null ? <Notice key="empty" tone="error">{tx("fileErrors.FILE_EMPTY")}</Notice> : null,
    seen.open ? earlier.error ? <LoadError key="open" error={earlier.error} onRetry={() => void earlier.refetch()} /> : <Notice key="open" tone="warning">{tx("file.resume", { done: seen.open.doneRows, left })}</Notice> : null,
    !seen.open && seen.finished ? <Notice key="seen" tone="info">{tx("file.seen", { date: format.date(seen.finished.createdAt) })}</Notice> : null,
    ...hints.map((hint) => <Notice key={hint.code} tone="info">{tx(`mapHints.${hint.code}`)}</Notice>),
  ].filter((item) => item !== null).slice(0, MAX_NOTICES);

  const open = columns.filter((column) => column.state === "suggested").length;
  const headerOptions = sheet.rows.slice(0, MAX_HEADER_ROW).map((row, index) => ({ value: String(index), label: tx("map.headerOption", { n: index + 1, text: row.filter(Boolean).slice(0, HEADER_WORDS).join(", ") || tx("map.blankRow") }) }));
  return (
    <div className="pc-stack" ref={body}>
      <StepHead title={tx("map.title")} lead={tx("map.lead")} />
      {notices}
      <div className="pc-card pc-imp-file">
        <FileSpreadsheet size={20} aria-hidden="true" />
        <div className="pc-imp-file__name">
          <p>{source.name}</p>
          <p className="pc-caption pc-num">{tx("map.size", { rows: tx("count.rows", { count: data.length }), columns: tx("count.columns", { count: columns.length }) })}</p>
        </div>
        {source.sheets.length > 1 ? <PickSelect id="import-sheet" label={tx("map.sheet")} value={String(state.sheet)} options={source.sheets.map((item, index) => ({ value: String(index), label: item.name }))} onChange={(value) => guard(() => { setProblem(null); dispatch({ type: "sheet", index: Number(value) }); })} /> : null}
        {sheet.rows.length > 0 && sheet.issue === null ? <PickSelect id="import-header" label={tx("map.header")} value={headerRow === null ? "" : String(headerRow)} options={headerRow === null ? [{ value: "", label: tx("map.headerChoose") }, ...headerOptions] : headerOptions} onChange={(value) => (value === "" ? undefined : guard(() => { setProblem(null); dispatch({ type: "header", row: Number(value) }); }))} /> : null}
        {kind === "staff" ? <PickSelect id="import-role" label={tx("map.defaultRole")} value={state.defaultRole} options={DEFAULT_ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))} onChange={(value) => { const role = DEFAULT_ROLES.find((item) => item === value); if (role) guard(() => dispatch({ type: "defaultRole", role })); }} /> : null}
        <Button variant="outline" size="sm" onClick={onBack}>{tx("map.changeFile")}</Button>
      </div>
      {headerRow === null || sheet.issue !== null ? null : <ColumnMapTable kind={kind} columns={columns} data={data} onAssign={assign} />}
      <p className="pc-sr" role="status">{spoken}</p>
      <SelectionBar summary={open > 0 ? tx("map.openSummary", { count: open }) : tx("map.summary", { count: columns.filter((column) => column.field !== null).length, total: columns.length })} error={problem}>
        <Button variant="ghost" onClick={onBack}>{tx("nav.back")}</Button>
        {open > 1 ? <Button variant="outline" onClick={() => { setProblem(null); dispatch({ type: "confirmSuggestions" }); }}>{tx("map.acceptAll", { count: open })}</Button> : null}
        <Button onClick={next}>{seen.open ? tx("file.resumeAction", { count: left }) : tx("map.next", { count: data.length })}</Button>
      </SelectionBar>
      {dialog}
    </div>
  );
}
