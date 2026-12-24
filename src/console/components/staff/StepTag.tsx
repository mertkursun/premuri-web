import { useTranslation } from "react-i18next";
import { stepLabel, type StepLabel } from "../../lib/stepModel";
import type { StepStatus } from "../../types/step";
import { Tag, type TagTone } from "../ui/Tag";

const TONE: Record<StepLabel, TagTone> = { enrolled: "success", missing: "neutral", oldApp: "neutral", renewing: "primary", waiting: "warning" };

export function StepTag({ status }: { status: StepStatus | undefined }) {
  const { t } = useTranslation("console");
  const label = status ? stepLabel(status) : null;
  return label ? <Tag tone={TONE[label]}>{t(`step.state.${label}`)}</Tag> : <>{t("common.none")}</>;
}
