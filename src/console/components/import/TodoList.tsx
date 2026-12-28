import { Check } from "lucide-react";
import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { Audience } from "../../lib/import/wizard";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { ImportKind, ImportReport, TodoPerson } from "../../services/importContract";

interface Todo { key: string; count: number; to: string; people?: readonly TodoPerson[] }

function todosOf({ todo, rows }: ImportReport, audience: Audience, isFresh: boolean): Todo[] {
  const created = rows.filter((row) => row.status === "created").length;
  const patients = withQuery(PATHS.home, { view: "manage" });
  if (audience === "home") {
    return [
      { key: "consentHome", count: todo.consentMissing.length, to: withQuery(PATHS.home, { view: "consent" }) },
      { key: "contactHome", count: todo.noContact.length, to: patients, people: todo.noContact },
      ...(isFresh ? [{ key: "family", count: created, to: patients }, { key: "carer", count: created, to: PATHS.staffAssign }] : []),
    ];
  }
  return [
    { key: "consent", count: todo.consentMissing.length, to: withQuery(FACILITY_PATHS.residents, { tab: "pending" }) },
    { key: "bed", count: todo.noBed.length, to: FACILITY_PATHS.beds },
    { key: "contact", count: todo.noContact.length, to: FACILITY_PATHS.residents, people: todo.noContact },
    { key: "profile", count: todo.profileReview, to: FACILITY_PATHS.residents },
  ];
}

/** "What's next?": consent first and alone in the filled button. A task that is finished meanwhile stays, as done. */
export function TodoList({ report, kind, audience, isFresh }: { report: ImportReport; kind: ImportKind; audience: Audience; isFresh: boolean }) {
  const { tx } = useImportText();
  const todos = todosOf(report, audience, isFresh);
  const [first] = useState(() => new Set(todos.filter((todo) => todo.count > 0).map((todo) => todo.key)));
  const shown = todos.filter((todo) => todo.count > 0 || first.has(todo.key));
  if (kind === "structure" || kind === "contacts") {
    const next = audience === "facility" ? FACILITY_PATHS[kind === "structure" ? "beds" : "residents"] : withQuery(PATHS.home, { view: "manage" });
    return <p><ConsoleLink className="pc-link" to={next}>{tx(`todo.see.${kind}`)}</ConsoleLink></p>;
  }
  return (
    <section className="pc-card pc-block" aria-labelledby="import-next">
      <h3 id="import-next" className="pc-subtitle">{tx("result.next")}</h3>
      {shown.length === 0 ? <p className="pc-caption">{tx("todo.nothing")}</p> : (
        <ul className="pc-imp-todo">
          {shown.map((todo) => (
            <li key={todo.key}>
              <div>
                <p className="pc-num">{todo.count > 0 ? tx(`todo.${todo.key}.text`, { count: todo.count }) : tx(`todo.${todo.key}.name`)}</p>
                {todo.people && todo.count > 0 ? (
                  <details>
                    <summary>{tx("todo.names")}</summary>
                    <ul className="pc-effects">{todo.people.map((person) => <li key={person.orgPatientId}>{audience === "facility" ? <ConsoleLink className="pc-link" to={`${FACILITY_PATHS.residents}/${person.orgPatientId}`}>{person.name}</ConsoleLink> : person.name}</li>)}</ul>
                  </details>
                ) : null}
              </div>
              {todo.count === 0 ? <span className="pc-tag pc-tag--success"><Check size={14} aria-hidden="true" />{tx("todo.done")}</span> : <ConsoleLink className={`pc-btn pc-btn--${todo.key.startsWith("consent") ? "primary" : "outline"} pc-btn--sm`} to={todo.to}>{tx(`todo.${todo.key}.action`)}</ConsoleLink>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
