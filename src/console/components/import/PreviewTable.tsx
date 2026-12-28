import { Check, CircleAlert } from "lucide-react";
import { useState, type Dispatch } from "react";
import { useTranslation } from "react-i18next";
import { useImportText } from "../../hooks/import/useImportText";
import { canBlank, fieldToFix, rowText } from "../../lib/import/previewModel";
import type { Choices } from "../../lib/import/serverCheck";
import type { PreparedRow, RowIssue } from "../../lib/import/types";
import type { Edits } from "../../lib/import/validateRow";
import type { WizardAction } from "../../lib/import/wizard";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import type { ImportKind, RowDecision, RowStatus } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Segment } from "../ui/Segment";
import { CellEditor } from "./CellEditor";

const PAGE = 100;

interface PreviewTableProps {
  kind: ImportKind;
  tab: RowStatus;
  rows: readonly PreparedRow[];
  edits: Edits;
  choices: Choices;
  isNarrow: boolean;
  isEmptyShown: boolean;
  reason: (issue: RowIssue) => string;
  dispatch: Dispatch<WizardAction>;
  onEdited: (row: number) => void;
  onExclude: (row: number) => void;
}

/** The rows of one tab. The roles are written out because a narrow screen lays the table out as cards, and `display` would take its meaning away. */
export function PreviewTable({ rows, isEmptyShown, ...props }: PreviewTableProps) {
  const { tx } = useImportText();
  const { kind, tab } = props;
  const [shown, setShown] = useState(PAGE);
  if (rows.length === 0) return <p className="pc-caption" tabIndex={-1} data-list="">{isEmptyShown ? tx(`preview.empty.${tab}`) : null}</p>;
  return (
    <div className="pc-card pc-panel" tabIndex={-1} data-list="">
      <table className="pc-table pc-imp-table pc-imp-rows" role="table">
        <caption className="pc-sr">{tx(`preview.tabs.${tab}`)}</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">{tx("resultFile.row")}</th>
            <th role="columnheader" scope="col">{tx(`preview.who.${kind}`)}</th>
            <th role="columnheader" scope="col">{tx(`preview.detail.${kind}`)}</th>
            <th role="columnheader" scope="col">{tx(tab === "error" ? "preview.fix" : "preview.note")}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">{rows.slice(0, shown).map((row) => <PreviewRow key={row.row} item={row} {...props} />)}</tbody>
      </table>
      {rows.length > shown ? (
        <div className="pc-panel__more">
          <p className="pc-caption pc-num">{tx("preview.shown", { shown, total: rows.length })}</p>
          <Button variant="outline" size="sm" onClick={() => setShown(shown + PAGE)}>{tx("preview.more")}</Button>
        </div>
      ) : null}
    </div>
  );
}

function PreviewRow({ item, kind, tab, edits, choices, reason, dispatch, onEdited, onExclude }: Omit<PreviewTableProps, "rows" | "isEmptyShown" | "isNarrow"> & { item: PreparedRow }) {
  const { tx } = useImportText();
  const { t } = useTranslation("console");
  const { row, status, issues, warnings, matchId } = item;
  const text = rowText(kind, item);
  const detail = kind === "staff" && item.values.role ? t(`roles.${String(item.values.role)}`) : text.detail;
  const isEdited = edits[row] !== undefined;
  const link = matchId && kind === "residents" ? <a className="pc-link" href={`${FACILITY_PATHS.residents}/${matchId}`} target="_blank" rel="noreferrer">{tx("preview.openRecord")}<span className="pc-sr"> {tx("preview.newTab")}</span></a> : null;
  const decision: RowDecision = choices.decisions[row] ?? "skip";
  return (
    <tr role="row" data-status={status}>
      <td role="cell" className="pc-num pc-imp-rows__no"><span className="pc-imp-rows__noword">{tx("resultFile.row")} </span>{row}</td>
      <th role="rowheader" scope="row"><strong>{text.name || tx("preview.noName")}</strong>{text.sub ? <span className="pc-cell-sub">{text.sub}</span> : null}</th>
      <td role="cell">{detail}</td>
      <td role="cell">
        <div className="pc-imp-fix">
          {status === "error" ? issues.map((issue, index) => {
            const field = fieldToFix(kind, issue);
            const id = `import-fix-${row}-${index}`;
            return (
              <div key={`${issue.code}-${issue.field ?? ""}`} className="pc-imp-fix__item">
                <p className="pc-field__error" id={`${id}-why`}><CircleAlert size={16} aria-hidden="true" /><span>{reason(issue)}</span></p>
                {field ? (
                  <div className="pc-actions">
                    <CellEditor id={id} field={field} label={tx("preview.editLabel", { row, field: tx(`fields.${field}`) })} value={item.raw[field] ?? ""} describedBy={`${id}-why`} onCommit={(next) => { onEdited(row); dispatch({ type: "edit", row, field, text: next }); }} />
                    {canBlank(kind, field, item.raw) ? <Button variant="ghost" size="sm" aria-label={tx("preview.clearNamed", { row, field: tx(`fields.${field}`) })} onClick={() => { onEdited(row); dispatch({ type: "blank", rows: [row], field }); }}>{tx("preview.clear")}</Button> : null}
                  </div>
                ) : null}
              </div>
            );
          }) : null}
          {tab === "error" && status !== "error" ? <p className="pc-imp-fixed" role="status"><Check size={16} aria-hidden="true" />{tx(status === "ready" ? "preview.fixed" : `preview.moved.${status}`)}</p> : null}
          {tab === "similar" && status === "similar" ? (
            <>
              <p>{issues.map(reason).join(" ")} {link}</p>
              <Segment<RowDecision> label={tx("preview.decide", { row })} value={decision} options={[{ value: "skip", label: tx("preview.skip") }, { value: "create", label: tx("preview.create") }]} onChange={(next) => dispatch({ type: "decide", rows: [row], decision: next })} />
            </>
          ) : null}
          {tab === "exists" ? <p>{issues.map(reason).join(" ")} {link}</p> : null}
          {status === "ready" && item.needsStructure ? <p className="pc-caption">{tx("preview.afterStructure")}</p> : null}
          {status === "ready" && warnings.length > 0 ? <p className="pc-caption">{warnings.map((warning) => tx(`warnings.${warning}`)).join(" ")}</p> : null}
          <div className="pc-actions">
            {isEdited ? <Button variant="ghost" size="sm" aria-label={tx("preview.revertNamed", { row })} onClick={() => dispatch({ type: "revert", row })}>{tx("preview.restore")}</Button> : null}
            {tab === "exists" ? null : <Button variant="ghost" size="sm" aria-label={tx("preview.removeNamed", { row })} onClick={() => onExclude(row)}>{tx("preview.remove")}</Button>}
          </div>
        </div>
      </td>
    </tr>
  );
}
