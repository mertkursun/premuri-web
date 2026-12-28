import { useState } from "react";
import { useTranslation } from "react-i18next";
import { dayMapKeys, useVisitMapState } from "../../hooks/useDayMap";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { setVisitMap } from "../../services/dayMap";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import { SettingsCard } from "./SettingsCard";
import { MAP_TILES } from "../schedule/map/constants";

/**
 * "Ziyaretleri haritada göster" (CARE-HOME-API §13.1): the owner's switch, off by default. Drawn for the owner only,
 * and not at all on a server without the function. Passive while Premuri has not opened the map in general.
 */
export function VisitMapCard() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const isOwner = role === "owner";
  const state = useVisitMapState(orgId, isOwner);
  const [isAsking, setIsAsking] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  if (!isOwner || !state.data) return null;
  const { isAllowed, isEnabled, canEdit } = state.data;
  const save = async (next: boolean) => {
    const result = await run(() => setVisitMap(orgId, next), [dayMapKeys.state(orgId)]);
    if (result.ok) setIsAsking(false);
  };
  return (
    <SettingsCard id="settings-visitMap" title={t("dayMap.settings.title")} fields={["visit_map_enabled"]}>
      <Switch
        label={t("dayMap.settings.switch")}
        hint={t(isAllowed ? "dayMap.settings.hint" : "dayMap.settings.notAllowed")}
        isOn={isEnabled && isAllowed}
        isDisabled={!isAllowed || !canEdit || isPending}
        onChange={(isOn) => {
          reset();
          if (isOn) setIsAsking(true);
          else void save(false);
        }}
      />
      {error && !isAsking ? <OrgErrorNotice error={error} /> : null}
      {isAsking ? (
        <Dialog title={t("dayMap.settings.confirmTitle")} onClose={() => setIsAsking(false)} isLocked={isPending}>
          <p>{t("dayMap.settings.confirmBody", { provider: MAP_TILES.provider })}</p>
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={isPending} onClick={() => setIsAsking(false)}>{t("common.cancel")}</Button>
            <Button isLoading={isPending} onClick={() => void save(true)}>{t("dayMap.settings.confirm")}</Button>
          </div>
        </Dialog>
      ) : null}
    </SettingsCard>
  );
}
