import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AlertFilter } from "../../hooks/useAlertFilter";
import { AI_NS } from "../../i18n/ns";
import { itemKey, sectionTitle } from "../../lib/briefingWords";
import { Button } from "../ui/Button";

/** Says what the list is narrowed to, and takes it away. */
export function AlertFilterBar({ filter, onClear }: { filter: AlertFilter; onClear: () => void }) {
  const { t } = useTranslation(AI_NS);
  const line = filter.count === null ? null : `${sectionTitle(t, { kind: filter.section, name: filter.facilityName })} · ${t(itemKey({ code: filter.code, kind: filter.section }), { count: filter.count })}`;
  return (
    <div className="pc-alertfilter" role="group" aria-label={t("briefing.filter.title")}>
      <div>
        <p><strong>{t("briefing.filter.title")}</strong>{line ? `: ${line}` : ""}</p>
        <p className="pc-caption">{t("briefing.filter.note")}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onClear}>
        <X size={16} aria-hidden="true" />{t("briefing.filter.clear")}
      </Button>
    </div>
  );
}
