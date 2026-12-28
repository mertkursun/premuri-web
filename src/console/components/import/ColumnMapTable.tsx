import { Check, ChevronDown, CircleHelp, CircleMinus, Lock, type LucideIcon } from "lucide-react";
import { useImportText } from "../../hooks/import/useImportText";
import { useMedia } from "../../../hooks/useMedia";
import { FIELDS, type Cell, type ColumnMatch, type Field, type MatchState } from "../../lib/import/types";
import type { ImportKind } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Tag, type TagTone } from "../ui/Tag";

type Look = "matched" | "suggested" | "unknown" | "locked";
const LOOK_OF: Record<MatchState, Look> = { exact: "matched", chosen: "matched", suggested: "suggested", unknown: "unknown", locked: "locked" };
const LOOKS: Record<Look, { tone: TagTone; icon: LucideIcon }> = {
  matched: { tone: "success", icon: Check },
  suggested: { tone: "warning", icon: CircleHelp },
  unknown: { tone: "neutral", icon: CircleMinus },
  locked: { tone: "neutral", icon: Lock },
};
const SAMPLES = 3;
const SKIP = "";
/** On a narrow screen what needs an answer comes first; what is settled is folded away (design §6). */
const NARROW: readonly { look: Look; isFolded: boolean }[] = [{ look: "suggested", isFolded: false }, { look: "unknown", isFolded: false }, { look: "matched", isFolded: true }, { look: "locked", isFolded: true }];

interface ColumnMapTableProps { kind: ImportKind; columns: readonly ColumnMatch[]; data: readonly (readonly Cell[])[]; onAssign: (column: number, field: Field | null) => void }

export function ColumnMapTable({ kind, columns, data, onAssign }: ColumnMapTableProps) {
  const { tx } = useImportText();
  const isNarrow = useMedia("(max-width: 640px)");
  const nameOf = (column: ColumnMatch) => column.header || tx("map.unnamed", { n: column.index + 1 });
  /* A forbidden value is not even drawn. */
  const samplesOf = ({ index, state }: ColumnMatch) => (state === "locked" ? tx("map.hidden") : [...new Set(data.flatMap((row) => row[index] || []))].slice(0, SAMPLES).join(" · ") || tx("map.empty"));

  const status = (column: ColumnMatch) => {
    const look = LOOK_OF[column.state];
    const { tone, icon: Icon } = LOOKS[look];
    return <Tag tone={tone}><Icon size={14} aria-hidden="true" />{tx(`map.status.${look}`)}</Tag>;
  };
  const field = (column: ColumnMatch) => {
    if (column.lock) return <p className="pc-caption">{tx(column.lock === "health" && kind === "patients" ? "map.lockedHealthHome" : `locks.${column.lock}`)}</p>;
    const id = `import-column-${column.index}`;
    const takenBy = (option: Field) => columns.find((other) => other.field === option && other.index !== column.index);
    return (
      <div className="pc-filterselect pc-imp-pick">
        <span className="pc-filterselect__frame">
          <select id={id} aria-label={tx("map.fieldFor", { column: nameOf(column) })} value={column.field ?? SKIP} onChange={(event) => onAssign(column.index, FIELDS[kind].find((option) => option === event.target.value) ?? null)}>
            <option value={SKIP}>{tx("map.skip")}</option>
            {FIELDS[kind].map((option) => {
              const owner = takenBy(option);
              return <option key={option} value={option}>{owner ? tx("map.taken", { field: tx(`fields.${option}`), column: nameOf(owner) }) : tx(`fields.${option}`)}</option>;
            })}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
        {column.state === "suggested" ? <Button variant="soft" size="sm" data-confirm="" aria-label={tx("map.acceptNamed", { column: nameOf(column), field: column.field ? tx(`fields.${column.field}`) : "" })} onClick={() => onAssign(column.index, column.field)}>{tx("map.accept")}</Button> : null}
        {column.field === "birth_year" ? <p className="pc-caption">{tx("map.yearOnly")}</p> : null}
      </div>
    );
  };

  if (isNarrow) {
    return NARROW.map(({ look, isFolded }) => {
      const own = columns.filter((column) => LOOK_OF[column.state] === look);
      if (own.length === 0) return null;
      const list = (
        <ul className="pc-imp-cards">
          {own.map((column) => (
            <li key={column.index} className="pc-card pc-imp-card" data-column={column.index} data-state={column.state}>
              <div className="pc-imp-card__top"><strong>{nameOf(column)}</strong>{status(column)}</div>
              <p className="pc-caption">{samplesOf(column)}</p>
              {field(column)}
            </li>
          ))}
        </ul>
      );
      return isFolded ? <details key={look} className="pc-imp-fold"><summary>{tx("map.group", { status: tx(`map.status.${look}`), count: own.length })}</summary>{list}</details> : <div key={look}>{list}</div>;
    });
  }
  return (
    <div className="pc-card pc-panel">
      <table className="pc-table pc-imp-table pc-imp-map">
        <caption className="pc-sr">{tx("map.title")}</caption>
        <thead>
          <tr>
            <th scope="col">{tx("map.column")}</th>
            <th scope="col" className="pc-imp-map__samples">{tx("map.samples")}</th>
            <th scope="col">{tx("map.match")}</th>
            <th scope="col">{tx("map.field")}</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.index} data-column={column.index} data-state={column.state}>
              <th scope="row"><strong>{nameOf(column)}</strong><span className="pc-cell-sub pc-imp-map__under">{samplesOf(column)}</span></th>
              <td className="pc-imp-map__samples pc-cell-muted">{samplesOf(column)}</td>
              <td>{status(column)}</td>
              <td>{field(column)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
