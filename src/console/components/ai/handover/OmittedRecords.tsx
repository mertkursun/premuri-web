import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import type { HandoverSource, OmittedRecord } from "../../../services/healthAi";
import { Notice } from "../../ui/Notice";
import { SourceNote, type SourceNoteProps } from "./SourceNote";

type Props = Omit<SourceNoteProps, "item"> & { records: readonly OmittedRecord[]; sources: ReadonlyMap<string, HandoverSource>; isVisits: boolean };

/** Records that were read and gave no line: said above the summary, each with its own text one press away. */
export function OmittedRecords({ records, sources, isVisits, ...rest }: Props) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  return (
    <>
      <Notice
        tone="warning"
        action={
          <button type="button" className="pc-link" aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} onClick={() => setIsOpen(!isOpen)}>
            {t(isOpen ? "handover.hideOmitted" : "handover.showOmitted")}
          </button>
        }
      >
        {t(isVisits ? "handover.omittedRecords" : "handover.omitted", { count: records.length })}
      </Notice>
      {isOpen ? (
        <ul id={listId} className="pc-handsum__list">
          {records.map((record) => {
            const item = sources.get(record.id);
            return (
              <li key={record.id} className="pc-handsum__line">
                {record.patientName ? <p className="pc-handsum__who">{record.patientName}</p> : null}
                {item ? <div className="pc-handsum__sources"><SourceNote item={item} {...rest} /></div> : <p className="pc-caption pc-num">{format.dateTime(record.at)}</p>}
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}
