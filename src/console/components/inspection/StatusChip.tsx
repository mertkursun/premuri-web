import { Check, Info, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import type { RuleStatus } from "../../lib/inspection/rules";

const STATUS: Record<RuleStatus, { icon: LucideIcon; tone: string }> = {
  missing: { icon: TriangleAlert, tone: "warning" },
  ok: { icon: Check, tone: "success" },
  info: { icon: Info, tone: "primary" },
  not_tracked: { icon: Minus, tone: "plain" },
  no_data: { icon: Minus, tone: "plain" },
};

/** Icon, word and colour together: never colour alone. */
export function StatusChip({ status }: { status: RuleStatus }) {
  const { t } = useTranslation(AI_NS);
  const { icon: Icon, tone } = STATUS[status];
  return (
    <span className="pc-chip pc-inspect__status" data-tone={tone}>
      <Icon size={14} aria-hidden="true" />
      {t(`inspection.state.${status}`)}
    </span>
  );
}
