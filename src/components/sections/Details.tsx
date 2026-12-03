import { useTranslation } from "react-i18next";
import { BleVisual, BabyVisual, CardVisual, CycleVisual, LangVisual, PregVisual, SummaryVisual } from "./detailVisuals";
import "./Details.css";

const TILES = [
  { id: "ble", Visual: BleVisual, wide: true },
  { id: "ai", Visual: SummaryVisual, wide: false },
  { id: "cycle", Visual: CycleVisual, wide: false },
  { id: "card", Visual: CardVisual, wide: true },
  { id: "baby", Visual: BabyVisual, wide: false },
  { id: "preg", Visual: PregVisual, wide: false },
  { id: "lang", Visual: LangVisual, wide: false },
] as const;

/** Seven small surfaces; each tile owns its own bit of motion instead of a shared card style. */
export default function Details() {
  const { t } = useTranslation("home");
  return (
    <section className="details" id="details" aria-labelledby="details-title">
      <div className="wrap">
        <p className="eyebrow details__eyebrow">{t("details.eyebrow")}</p>
        <h2 id="details-title" className="details__title">{t("details.title")}</h2>
        <ul className="details__grid">
          {TILES.map(({ id, Visual, wide }) => (
            <li key={id} className={wide ? "tile tile--wide" : "tile"}>
              <div className="tile__visual" aria-hidden="true"><Visual /></div>
              <div className="tile__body">
                <h3>{t(`details.${id}.title`)}</h3>
                <p>{t(`details.${id}.body`)}</p>
                <span className="tile__tag">{t(`details.${id}.tag`)}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
