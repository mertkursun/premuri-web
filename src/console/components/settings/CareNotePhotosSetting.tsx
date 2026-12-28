import { useTranslation } from "react-i18next";
import { photoKeys, useCareNotePhotoState } from "../../hooks/useCareNotePhotos";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { setCareNotePhotos } from "../../services/careNotePhotos";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import { SettingsCard } from "./SettingsCard";

/** Photos on care notes: off by default; owner and manager. Not drawn for a coordinator or an older server. */
export function CareNotePhotosSetting() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const state = useCareNotePhotoState(orgId);
  const { run, isPending, error, reset } = useOrgAction();
  if (role === "coordinator" || !state.data) return null;
  return (
    <SettingsCard id="settings-carePhotos" title={t("carePhotos.settings.title")} fields={["care_note_photos_enabled"]}>
      <Switch
        label={t("carePhotos.settings.switch")}
        hint={t("carePhotos.settings.hint")}
        isOn={state.data.isEnabled}
        isDisabled={!state.data.canEdit || isPending}
        onChange={(isOn) => {
          reset();
          void run(() => setCareNotePhotos(orgId, isOn), [photoKeys.state(orgId)]);
        }}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
    </SettingsCard>
  );
}
