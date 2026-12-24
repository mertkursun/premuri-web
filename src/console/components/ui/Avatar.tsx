import { UserX } from "lucide-react";
import { initials, personSlot } from "../../lib/format";

/** Initials on a stable light colour, a sign without a colour for a deleted account; the name is always written next to it, so it is hidden from screen readers. */
export function Avatar({ id, name, isNeutral = false, isGone = false }: { id: string; name: string; isNeutral?: boolean; isGone?: boolean }) {
  return (
    <span className={`pc-avatar pc-avatar--${isNeutral || isGone ? "neutral" : personSlot(id)}`} aria-hidden="true">
      {isGone ? <UserX size={16} /> : initials(name)}
    </span>
  );
}
