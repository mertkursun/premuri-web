import { useTranslation } from "react-i18next";

/** The door plate "201 · A" (DESIGN-CARE-HOME §4.2); read out as "Oda 201, yatak A". A resident without a bed gets a dashed plate. */
export function DoorPlate({ room, bed }: { room: string | null; bed: string | null }) {
  const { t } = useTranslation("console");
  if (!room || !bed) return <span className="pc-plate pc-plate--none">{t("facility.plate.none")}</span>;
  return (
    <span className="pc-plate pc-num">
      <span aria-hidden="true">{room} · {bed}</span>
      <span className="pc-sr">{t("facility.plate.spoken", { room, bed })}</span>
    </span>
  );
}
