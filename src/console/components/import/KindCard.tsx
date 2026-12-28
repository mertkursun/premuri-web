import { Bed, Contact, UserRound, Users, HeartHandshake, type LucideIcon } from "lucide-react";
import { useImportText } from "../../hooks/import/useImportText";
import { sampleUrl } from "../../lib/import/samples";
import type { Audience } from "../../lib/import/wizard";
import type { ImportKind } from "../../services/importContract";
import type { FacilityKind } from "../../types/facility";
import { Button } from "../ui/Button";
import { Tag } from "../ui/Tag";

const ICONS: Record<ImportKind, LucideIcon> = { structure: Bed, residents: Contact, patients: UserRound, contacts: HeartHandshake, staff: Users };

interface KindCardProps {
  kind: ImportKind;
  number: number;
  audience: Audience;
  facilityKind: FacilityKind | null;
  /** "54 residents registered". */
  known: string | null;
  isSuggested: boolean;
  /** Relatives before the people they belong to: the card can be reached and says why it does not open. */
  isWaiting: boolean;
  lang: "tr" | "en";
  onStart: () => void;
}

export function KindCard({ kind, number, audience, facilityKind, known, isSuggested, isWaiting, lang, onStart }: KindCardProps) {
  const { tx } = useImportText();
  const Icon = ICONS[kind];
  const title = `import-kind-${kind}`;
  const why = `${title}-why`;
  return (
    <li className="pc-card pc-imp-kind" data-suggested={isSuggested || undefined} data-waiting={isWaiting || undefined} aria-labelledby={title}>
      <div className="pc-imp-kind__top">
        <span className="pc-imp-kind__icon" aria-hidden="true"><Icon size={20} /></span>
        {isSuggested ? <Tag tone="primary">{tx("kind.next")}</Tag> : null}
      </div>
      <h3 id={title} className="pc-subtitle pc-num">{number}. {tx(`kinds.${kind}`)}</h3>
      <p className="pc-caption">{tx(`kind.holds.${kind}`)}</p>
      <p className="pc-caption pc-num pc-imp-kind__state" id={why}>{isWaiting ? tx("kind.needPeople", { people: tx(`person.${audience}.accusative`) }) : known}</p>
      <Button variant={isSuggested ? "primary" : "outline"} isBlock aria-disabled={isWaiting || undefined} aria-describedby={isWaiting ? why : undefined} aria-label={tx("kind.startNamed", { kind: tx(`kinds.${kind}`) })} onClick={() => (isWaiting ? undefined : onStart())}>
        {tx("kind.start")}
      </Button>
      <a className="pc-link" href={sampleUrl(kind, facilityKind, lang, "xlsx")} download>{tx(`kind.sample.${kind}`)}</a>
    </li>
  );
}
