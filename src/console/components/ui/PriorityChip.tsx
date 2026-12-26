import { CalendarX, Check, Clock, Heart, Package, Shield, Siren, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OverviewKind } from "../../lib/overviewModel";

const ICONS: Record<OverviewKind, LucideIcon> = { sos: Siren, checkin: Heart, visit: CalendarX, dose: Clock, stock: Package, consent: Shield, ok: Check };

/** Colour + icon + words, never colour alone (DESIGN-CONSOLE §3.2). `label` replaces the words of the kind (care home alerts). */
export function PriorityChip({ kind, label }: { kind: OverviewKind; label?: string }) {
  const { t } = useTranslation("console");
  return (
    <span className={`pc-chip pc-chip--${kind}`}>
      <KindIcon kind={kind} size={14} />
      {label ?? t(`priority.${kind}`)}
    </span>
  );
}

export function KindIcon({ kind, size }: { kind: OverviewKind; size: number }) {
  const Icon = ICONS[kind];
  return <Icon size={size} aria-hidden="true" />;
}
