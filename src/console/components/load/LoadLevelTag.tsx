import { ArrowDown, Check, CircleAlert, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { LoadAbsence, LoadLevel } from "../../types/load";
import { Tag, type TagTone } from "../ui/Tag";

const LEVELS: Record<LoadLevel, { icon: LucideIcon; tone: TagTone }> = {
  low: { icon: ArrowDown, tone: "neutral" },
  normal: { icon: Check, tone: "success" },
  high: { icon: TriangleAlert, tone: "warning" },
  over: { icon: CircleAlert, tone: "danger" },
};

interface LoadLevelTagProps { level: LoadLevel; isUnavailable: boolean; absence?: LoadAbsence | null }

/** The level as the server set it, always with its word; a person who is away today shows the dates instead (no reason is kept). */
export function LoadLevelTag({ level, isUnavailable, absence }: LoadLevelTagProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  if (isUnavailable) return <Tag>{absence ? t("load.unavailableRange", { from: format.day(absence.startsOn), to: format.day(absence.endsOn) }) : t("load.unavailable")}</Tag>;
  const { icon: Icon, tone } = LEVELS[level];
  return (
    <Tag tone={tone}>
      <Icon size={14} aria-hidden="true" />
      {t(`load.level.${level}`)}
    </Tag>
  );
}
