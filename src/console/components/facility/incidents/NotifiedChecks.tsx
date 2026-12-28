import { useTranslation } from "react-i18next";
import { INCIDENT_NOTIFIED, type IncidentNotified } from "../../../types/facilityGaps2";

interface NotifiedChecksProps { idPrefix: string; value: readonly IncidentNotified[]; locked?: readonly IncidentNotified[]; onChange: (value: IncidentNotified[]) => void }

/** Who was told. `locked` are already on the incident: the list only grows. */
export function NotifiedChecks({ idPrefix, value, locked = [], onChange }: NotifiedChecksProps) {
  const { t } = useTranslation("console");
  return (
    <fieldset className="pc-fieldset">
      <legend>{t("facility.incidents.fields.notified")}</legend>
      <div className="pc-g2-checks">
        {INCIDENT_NOTIFIED.map((code) => {
          const isLocked = locked.includes(code);
          return (
            <div className="pc-check" key={code}>
              <input
                id={`${idPrefix}-${code}`}
                type="checkbox"
                checked={isLocked || value.includes(code)}
                disabled={isLocked}
                onChange={(event) => onChange(event.target.checked ? [...value, code] : value.filter((item) => item !== code))}
              />
              <label htmlFor={`${idPrefix}-${code}`}>{t(`facility.incidents.notified.${code}`)}</label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
