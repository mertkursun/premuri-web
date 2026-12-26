import { useTranslation } from "react-i18next";
import { OPENABLE_MODULES, isOpened, withOverride } from "../../lib/facility/profile";
import { CARE_PROFILES, type ModuleOverrides } from "../../types/facility";

interface ModuleOverridesFieldProps { value: ModuleOverrides; isDisabled: boolean; onChange: (next: ModuleOverrides) => void }

/**
 * The modules a facility opens for a care profile beyond the default (CARE-HOME-API §10). Only cells that can be
 * opened are offered: one group of check boxes per profile.
 */
export function ModuleOverridesField({ value, isDisabled, onChange }: ModuleOverridesFieldProps) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-stack">
      <p className="pc-caption">{t("facility.modules.note")}</p>
      {CARE_PROFILES.map((profile) => (
        <fieldset key={profile} className="pc-fieldset" disabled={isDisabled}>
          <legend>{t("facility.modules.openFor", { profile: t(`facility.careProfile.${profile}`) })}</legend>
          {OPENABLE_MODULES[profile].map((module) => (
            <div key={module} className="pc-check">
              <input id={`mo-${profile}-${module}`} type="checkbox" checked={isOpened(value, profile, module)} onChange={(event) => onChange(withOverride(value, profile, module, event.target.checked))} />
              <label htmlFor={`mo-${profile}-${module}`}>{t(`facility.modules.name.${module}`)}</label>
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
