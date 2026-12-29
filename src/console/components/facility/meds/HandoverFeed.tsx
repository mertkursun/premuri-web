import { CircleCheck, ListTodo } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isOpen, sortNotes } from "../../../lib/facility/mar";
import type { Handover, HandoverAuto } from "../../../types/facilityMeds";
import { TranslateNote } from "../../ai/TranslateNote";
import { Tag } from "../../ui/Tag";

/** The notes of a unit's handover as cards, open tasks first. Read only. */
export function HandoverFeed({ handover }: { handover: Handover }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  if (handover.notes.length === 0) return <p className="pc-caption">{t("facility.meds.handover.noNotes")}</p>;
  return (
    <ul className="pc-handover__notes">
      {sortNotes(handover.notes).map((note) => (
        <li key={note.id} className="pc-handover__note" data-open={isOpen(note) ? "" : undefined}>
          <div className="pc-handover__notehead">
            <p className="pc-meds__tags">
              <Tag>{t(`facility.meds.handover.category.${note.category}`)}</Tag>
              {note.isHigh ? <Tag tone="danger">{t("facility.meds.handover.high")}</Tag> : null}
              {isOpen(note) ? <Tag tone="warning"><ListTodo size={14} aria-hidden="true" />{t("facility.meds.handover.openTask")}</Tag> : null}
              {note.isOpenTask && note.closedAt ? <Tag tone="success"><CircleCheck size={14} aria-hidden="true" />{t("facility.meds.handover.closedTask")}</Tag> : null}
            </p>
            <p className="pc-caption pc-num">{format.dateTime(note.createdAt)}</p>
          </div>
          {note.residentName ? <p className="pc-handover__who">{note.residentName}</p> : null}
          <p className="pc-handover__body">{note.body}</p>
          {/* A note about no one person is never read by the model (CONSOLE-AI-CONTRACT §18). */}
          {note.residentName ? <TranslateNote source="handover" id={note.id} text={note.body} /> : null}
          <p className="pc-caption">{note.authorName ?? t("facility.meds.unknownPerson")}</p>
        </li>
      ))}
    </ul>
  );
}

/** What the server works out from the records (not written by anyone): one compact row each. */
export function HandoverAutoList({ handover }: { handover: Handover }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const autoText = (item: HandoverAuto) => [item.residentName, item.medicationName, item.doseTime, item.dueAt ? format.dateTime(item.dueAt) : null].filter(Boolean).join(" · ");
  if (handover.auto.length === 0) return null;
  return (
    <section className="pc-handover__side" aria-labelledby="handover-auto-title">
      <h3 className="pc-meds__subtitle" id="handover-auto-title" title={t("facility.meds.handover.autoNote")}>{t("facility.meds.handover.autoTitle")}</h3>
      <ul className="pc-handover__auto">
        {handover.auto.map((item, index) => (
          <li key={`${item.kind}-${index}`}>
            <strong>{t(`facility.meds.handover.auto.${item.kind}`)}</strong>
            <span className="pc-caption pc-num">{autoText(item)}</span>
          </li>
        ))}
      </ul>
      <p className="pc-caption">{t("facility.meds.handover.autoNote")}</p>
    </section>
  );
}
