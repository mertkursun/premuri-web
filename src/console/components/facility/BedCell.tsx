import { ArrowRightLeft, Ban, Shield, UserPlus } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { useTranslation } from "react-i18next";
import type { BedView } from "../../lib/facility/bedMap";
import { ConsoleLink } from "../../routes/Redirect";

interface BedCellProps {
  roomName: string;
  view: BedView;
  /** Set when the reader may move residents; opens the move dialog for the resident of this bed. */
  onMove?: () => void;
  /** Set when the reader may admit: the address of the admission flow with this bed chosen. */
  admitHref?: string;
}

/**
 * One bed of the map (DESIGN-CARE-HOME §4.4): occupied, held (resident away or consent awaited), free, out of service.
 * The state is written out; colour and frame only repeat it.
 */
export function BedCell({ roomName, view, onMove, admitHref }: BedCellProps) {
  const { t } = useTranslation("console");
  const { bed, state, resident } = view;
  const spoken = t("facility.plate.spoken", { room: roomName, bed: bed.label });
  return (
    <li className="pc-bed" data-state={state} data-bed={bed.id}>
      <p className="pc-bed__label pc-num">
        <span aria-hidden="true">{bed.label}</span>
        <span className="pc-sr">{spoken}</span>
      </p>
      {resident ? (
        <>
          <Avatar id={resident.orgPatientId} name={resident.displayName} />
          <p className="pc-bed__name">{resident.displayName}</p>
          <p className="pc-bed__meta pc-num">
            {state === "reserved" ? <Shield size={14} aria-hidden="true" /> : null}
            {[state === "reserved" ? t(`facility.status.${resident.status}`) : null, resident.birthYear ? t("facility.residents.born", { year: resident.birthYear }) : null, resident.careLevel].filter(Boolean).join(" · ")}
          </p>
          {onMove ? (
            <button type="button" className="pc-btn pc-btn--ghost pc-btn--sm" data-move onClick={onMove} aria-label={t("facility.beds.moveNamed", { name: resident.displayName })}>
              <ArrowRightLeft size={14} aria-hidden="true" />
              {t("facility.beds.move")}
            </button>
          ) : null}
        </>
      ) : state === "out" ? (
        <p className="pc-bed__meta">
          <Ban size={14} aria-hidden="true" />
          {t("facility.beds.outOfService")}
        </p>
      ) : (
        <>
          <p className="pc-bed__meta">{t("facility.beds.free")}</p>
          {admitHref ? (
            <ConsoleLink className="pc-btn pc-btn--ghost pc-btn--sm" to={admitHref} aria-label={t("facility.beds.placeHere", { plate: spoken })}>
              <UserPlus size={14} aria-hidden="true" />
              {t("facility.beds.place")}
            </ConsoleLink>
          ) : null}
        </>
      )}
    </li>
  );
}
