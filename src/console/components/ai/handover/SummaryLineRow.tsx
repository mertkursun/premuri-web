import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../../i18n/ns";
import type { HandoverSource, SummaryLine } from "../../../services/healthAi";
import { SourceNote, type SourceNoteProps } from "./SourceNote";

type Props = Omit<SourceNoteProps, "item"> & { line: SummaryLine; sources: ReadonlyMap<string, HandoverSource> };

/** One sentence of the summary with the record it came from, one press away. */
export function SummaryLineRow({ line, sources, ...rest }: Props) {
  const { t } = useTranslation(AI_NS);
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const items = line.sources.flatMap((source) => sources.get(source.id) ?? []);
  return (
    <li className="pc-handsum__line">
      {line.patientName ? <p className="pc-handsum__who">{line.patientName}</p> : null}
      <p>{line.text}</p>
      {items.length > 0 ? (
        <button type="button" className="pc-aidraft__chip" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined} onClick={() => setIsOpen(!isOpen)}>
          {t(isOpen ? "handover.hideNote" : "handover.showNote")}
        </button>
      ) : null}
      {isOpen ? <div id={panelId} className="pc-handsum__sources">{items.map((item) => <SourceNote key={item.id} item={item} {...rest} />)}</div> : null}
    </li>
  );
}
