import { CircleCheck, ListTodo } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isOpen, sortNotes } from "../../../lib/facility/mar";
import type { Handover, HandoverAuto } from "../../../types/facilityMeds";
import { Tag } from "../../ui/Tag";

/** The notes of a unit's handover, open tasks first, then what the server works out from the records. Read only. */
export function HandoverFeed({ handover }: { handover: Handover }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const autoText = (item: HandoverAuto) => [item.residentName, item.medicationName, item.doseTime, item.dueAt ? format.dateTime(item.dueAt) : null].filter(Boolean).join(" · ");
  return (
    <div className="pc-handover__feed">
      {handover.notes.length === 0 ? (
        <p className="pc-caption">{t("facility.meds.handover.noNotes")}</p>
      ) : (
        <ul className="pc-handover__notes">
          {sortNotes(handover.notes).map((note) => (
            <li key={note.id} className="pc-handover__note" data-open={isOpen(note) ? "" : undefined}>
              <p className="pc-meds__tags">
                <Tag>{t(`facility.meds.handover.category.${note.category}`)}</Tag>
                {note.isHigh ? <Tag tone="danger">{t("facility.meds.handover.high")}</Tag> : null}
                {isOpen(note) ? <Tag tone="warning"><ListTodo size={14} aria-hidden="true" />{t("facility.meds.handover.openTask")}</Tag> : null}
                {note.isOpenTask && note.closedAt ? <Tag tone="success"><CircleCheck size={14} aria-hidden="true" />{t("facility.meds.handover.closedTask")}</Tag> : null}
              </p>
              {note.residentName ? <p className="pc-cell-name">{note.residentName}</p> : null}
              <p className="pc-handover__body">{note.body}</p>
              <p className="pc-caption pc-num">{[note.authorName ?? t("facility.meds.unknownPerson"), format.dateTime(note.createdAt)].join(" · ")}</p>
            </li>
          ))}
        </ul>
      )}
      {handover.auto.length > 0 ? (
        <>
          <h3 className="pc-meds__subtitle">{t("facility.meds.handover.autoTitle")}</h3>
          <p className="pc-caption">{t("facility.meds.handover.autoNote")}</p>
          <ul className="pc-handover__auto">
            {handover.auto.map((item, index) => (
              <li key={`${item.kind}-${index}`}>
                <strong>{t(`facility.meds.handover.auto.${item.kind}`)}</strong>
                <span className="pc-num">{autoText(item)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
